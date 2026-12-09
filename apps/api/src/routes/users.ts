import {
  RESOURCE_ERRORS,
  createUserRequestSchema,
  isStaffRole,
  setUserProjectsRequestSchema,
  updateUserRequestSchema,
  type Role,
  type TeamResponse,
  type UserListResponse,
  type UserResponse,
} from '@duwoh/shared';
import { asc, eq, inArray } from 'drizzle-orm';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { invitationAccepted, invitationEmail, issueInvitationToken } from '../auth/invitations.js';
import { notFound, parseId, requireAdmin, requireStaff } from '../auth/permissions.js';
import { requireAuth } from '../auth/plugin.js';
import { revokeAllSessions } from '../auth/sessions.js';
import { projectMembers, projectViewers, projects, users } from '../db/schema/index.js';
import { isUniqueViolation } from '../lib/db-errors.js';
import { AppError } from '../lib/errors.js';
import { parseBody } from '../lib/validation.js';
import { assignableUser, loadAdminUser, loadAdminUsers } from '../resources/users.js';
import { closeRunning, runningOf } from '../resources/time.js';
import type { RouteDeps } from './deps.js';

const emailTaken = () =>
  new AppError(409, RESOURCE_ERRORS.EMAIL_TAKEN, 'Ya hay un usuario con ese email.');

export function userRoutes(app: FastifyInstance, deps: RouteDeps): void {
  const { config, db, clock, mailer, background, authenticate } = deps;
  const adminOnly = { preHandler: [authenticate, requireAdmin] };

  async function getUserOr404(id: string): Promise<UserResponse> {
    const user = await loadAdminUser(db, id);
    if (!user) throw notFound('El usuario');
    return { user };
  }

  /** Crea un token nuevo (invalida el anterior) y manda el email después de responder. */
  async function sendInvitation(
    request: FastifyRequest,
    user: { id: string; email: string; name: string; role: Role },
  ) {
    const token = await issueInvitationToken(db, user.id, clock());
    const link = `${config.webOrigin}/invitacion/${token}`;
    background.run(
      () => mailer.send(invitationEmail(user.email, user.name, link, user.role)),
      (error) =>
        request.log.error(
          { reason: error instanceof Error ? error.message : 'desconocido' },
          'no se pudo enviar el email de invitación',
        ),
    );
  }

  app.get('/users', adminOnly, async (): Promise<UserListResponse> => {
    return { users: await loadAdminUsers(db) };
  });

  app.post('/users', adminOnly, async (request, reply) => {
    const body = parseBody(createUserRequestSchema, request.body);
    const [created] = await db
      .insert(users)
      .values({ ...body, passwordHash: null })
      .onConflictDoNothing({ target: users.email })
      .returning({ id: users.id, email: users.email, name: users.name, role: users.role });
    if (!created) throw emailTaken();

    await sendInvitation(request, created);
    return reply.code(201).send(await getUserOr404(created.id));
  });

  app.post('/users/:id/invitation', adminOnly, async (request, reply) => {
    const id = parseId((request.params as { id?: unknown }).id, 'El usuario');
    const [user] = await db
      .select({
        id: users.id,
        email: users.email,
        name: users.name,
        role: users.role,
        isActive: users.isActive,
        accepted: invitationAccepted,
      })
      .from(users)
      .where(eq(users.id, id));
    if (!user) throw notFound('El usuario');
    if (user.accepted || !user.isActive) {
      throw new AppError(
        409,
        RESOURCE_ERRORS.INVITATION_NOT_PENDING,
        user.accepted
          ? 'El usuario ya eligió su contraseña.'
          : 'El usuario está desactivado: activalo antes de reenviar la invitación.',
      );
    }
    await sendInvitation(request, user);
    return reply.code(202).send();
  });

  app.patch('/users/:id', adminOnly, async (request): Promise<UserResponse> => {
    const auth = requireAuth(request);
    const id = parseId((request.params as { id?: unknown }).id, 'El usuario');
    const body = parseBody(updateUserRequestSchema, request.body);

    // Un admin no se puede desactivar ni quitarse el rol: siempre queda al menos el que hace el cambio.
    if (id === auth.user.id && (body.isActive === false || (body.role && body.role !== 'admin'))) {
      throw new AppError(
        409,
        RESOURCE_ERRORS.SELF_CHANGE,
        'No podés desactivarte ni quitarte el rol de admin a vos mismo.',
      );
    }

    const now = clock();
    await db.transaction(async (tx) => {
      const [current] = await tx
        .select({ id: users.id, role: users.role })
        .from(users)
        .where(eq(users.id, id));
      if (!current) throw notFound('El usuario');
      // `client` y el equipo son tipos de cuenta distintos (proyectos en tablas distintas).
      if (body.role && isStaffRole(body.role) !== isStaffRole(current.role)) {
        throw new AppError(
          409,
          RESOURCE_ERRORS.ROLE_CHANGE_NOT_ALLOWED,
          'Un cliente no puede pasar a ser del equipo ni al revés: creá otro usuario.',
        );
      }
      if (Object.values(body).some((value) => value !== undefined)) {
        try {
          await tx.update(users).set(body).where(eq(users.id, id));
        } catch (error) {
          if (isUniqueViolation(error, 'users_email_unique')) throw emailTaken();
          throw error;
        }
      }
      if (body.isActive === false) {
        await revokeAllSessions(tx, id, now);
        // Si tenía el cronómetro corriendo, se corta en el momento de la desactivación.
        await closeRunning(tx, runningOf(id), now);
      }
    });
    return getUserOr404(id);
  });

  app.put('/users/:id/projects', adminOnly, async (request): Promise<UserResponse> => {
    const id = parseId((request.params as { id?: unknown }).id, 'El usuario');
    const projectIds = [
      ...new Set(parseBody(setUserProjectsRequestSchema, request.body).projectIds),
    ];

    await db.transaction(async (tx) => {
      const [user] = await tx
        .select({ id: users.id, role: users.role })
        .from(users)
        .where(eq(users.id, id));
      if (!user) throw notFound('El usuario');
      if (projectIds.length > 0) {
        const found = await tx
          .select({ id: projects.id })
          .from(projects)
          .where(inArray(projects.id, projectIds));
        if (found.length !== projectIds.length) {
          throw new AppError(400, RESOURCE_ERRORS.VALIDATION_ERROR, 'Algún proyecto no existe.');
        }
      }
      // Un cliente sigue el avance (project_viewers); el equipo trabaja en el proyecto (project_members).
      const table = isStaffRole(user.role) ? projectMembers : projectViewers;
      await tx.delete(table).where(eq(table.userId, id));
      if (projectIds.length > 0) {
        await tx.insert(table).values(projectIds.map((projectId) => ({ projectId, userId: id })));
      }
    });
    return getUserOr404(id);
  });

  /** Para elegir a quién asignar una tarea. Cualquier usuario del equipo; solo id y nombre. */
  app.get(
    '/team',
    { preHandler: [authenticate, requireStaff] },
    async (): Promise<TeamResponse> => {
      const team = await db
        .select({ id: users.id, name: users.name })
        .from(users)
        .where(assignableUser)
        .orderBy(asc(users.name));
      return { team };
    },
  );
}
