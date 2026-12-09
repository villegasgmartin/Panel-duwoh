import { describe, expect, it } from 'vitest';
import { adminUser } from '../../test/fixtures';
import { filterUsers, rolesFor, userState } from './userUtils';

describe('usuarios: utilidades', () => {
  const ana = adminUser({ name: 'Ana Pérez', email: 'ana@duwoh.test', role: 'admin' });
  const brenda = adminUser({ name: 'Brenda', email: 'brenda@duwoh.test', invitationPending: true });
  const clara = adminUser({
    name: 'Clara',
    email: 'clara@cliente.test',
    role: 'client',
    isActive: false,
  });
  const all = [ana, brenda, clara];

  it('estado: desactivado gana a pendiente', () => {
    expect(userState(ana)).toBe('active');
    expect(userState(brenda)).toBe('pending');
    expect(userState({ ...brenda, isActive: false })).toBe('inactive');
  });

  it('un client no puede pasar al equipo, ni al revés', () => {
    expect(rolesFor('client')).toEqual(['client']);
    expect(rolesFor('member')).toEqual(['admin', 'member']);
  });

  it('filtra por rol, estado y búsqueda sin tildes', () => {
    expect(filterUsers(all, { role: 'client', state: '', q: '' })).toEqual([clara]);
    expect(filterUsers(all, { role: '', state: 'pending', q: '' })).toEqual([brenda]);
    expect(filterUsers(all, { role: '', state: '', q: 'perez' })).toEqual([ana]);
    expect(filterUsers(all, { role: '', state: '', q: 'cliente.test' })).toEqual([clara]);
  });
});
