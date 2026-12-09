import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { isSectionActive, sectionsFor } from '../app/sections';
import { renderWithProviders } from '../test/render';
import { Sidebar } from './Sidebar';

const titles = (role: 'admin' | 'member' | 'client') => sectionsFor(role).map((s) => s.title);

describe('menú por rol', () => {
  it('admin ve todas las secciones', () => {
    expect(titles('admin')).toEqual([
      'Inicio',
      'Clientes',
      'Proyectos',
      'Tareas',
      'Tiempo',
      'Usuarios',
    ]);
  });

  it('member no ve Tiempo ni Usuarios', () => {
    expect(titles('member')).toEqual(['Inicio', 'Clientes', 'Proyectos', 'Tareas']);
  });

  it('client no tiene menú', () => {
    expect(titles('client')).toEqual([]);
  });

  it('la sección activa sale de la URL, incluidas las subrutas', () => {
    expect(isSectionActive('/clientes', '/clientes/abc')).toBe(true);
    expect(isSectionActive('/', '/clientes')).toBe(false);
    expect(isSectionActive('/', '/')).toBe(true);
    expect(isSectionActive('/clientes', '/clientesx')).toBe(false);
  });

  it('el sidebar del member muestra sus links y marca el actual', () => {
    renderWithProviders(<Sidebar role="member" />, { route: '/proyectos/123' });
    const nav = screen.getByRole('navigation', { name: 'Secciones' });
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      'Inicio',
      'Clientes',
      'Proyectos',
      'Tareas',
    ]);
    expect(within(nav).getByRole('link', { name: 'Proyectos' })).toHaveClass('Mui-selected');
    expect(within(nav).queryByRole('link', { name: 'Usuarios' })).not.toBeInTheDocument();
  });
});
