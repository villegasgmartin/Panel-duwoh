import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { fakeSession, renderWithProviders, userWith } from '../test/render';
import { PublicOnly, RequireAuth, RequireRole } from './guards';

/** Mismo árbol de guards que AppRoutes, con páginas de texto. */
function TestRoutes() {
  return (
    <Routes>
      <Route element={<PublicOnly />}>
        <Route path="/login" element={<p>login</p>} />
      </Route>
      <Route element={<RequireAuth />}>
        <Route path="/avance" element={<p>avance</p>} />
        <Route element={<RequireRole roles={['admin', 'member']} />}>
          <Route path="/" element={<p>inicio</p>} />
          <Route path="/clientes" element={<p>clientes</p>} />
          <Route element={<RequireRole roles={['admin']} />}>
            <Route path="/usuarios" element={<p>usuarios</p>} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}

const at = (route: string, session = fakeSession()) =>
  renderWithProviders(<TestRoutes />, { route, session });
const path = () => screen.getByTestId('location').textContent;

describe('guards', () => {
  it('sin sesión, una ruta privada va al login', () => {
    at('/clientes');
    expect(path()).toBe('/login');
    expect(screen.getByText('login')).toBeInTheDocument();
  });

  it('mientras se verifica la sesión no redirige', () => {
    at('/clientes', fakeSession({ status: 'loading' }));
    expect(path()).toBe('/clientes');
    expect(screen.getByLabelText('Cargando')).toBeInTheDocument();
  });

  it('un cliente que entra a una ruta del equipo va a /avance', () => {
    at('/clientes', fakeSession({ user: userWith('client') }));
    expect(path()).toBe('/avance');
  });

  it('un cliente en el inicio va a /avance', () => {
    at('/', fakeSession({ user: userWith('client') }));
    expect(path()).toBe('/avance');
  });

  it('un member no entra a /usuarios: vuelve al inicio', () => {
    at('/usuarios', fakeSession({ user: userWith('member') }));
    expect(path()).toBe('/');
  });

  it('un admin entra a /usuarios', () => {
    at('/usuarios', fakeSession({ user: userWith('admin') }));
    expect(screen.getByText('usuarios')).toBeInTheDocument();
  });

  it('el equipo también ve /avance', () => {
    at('/avance', fakeSession({ user: userWith('member') }));
    expect(screen.getByText('avance')).toBeInTheDocument();
  });

  it('con sesión, el login redirige al inicio de su rol', () => {
    at('/login', fakeSession({ user: userWith('member') }));
    expect(path()).toBe('/');
  });

  it('con sesión de cliente, el login redirige a /avance', () => {
    at('/login', fakeSession({ user: userWith('client') }));
    expect(path()).toBe('/avance');
  });
});
