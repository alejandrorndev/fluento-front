import { render, screen } from '@testing-library/react';
import { LevelProgress } from './LevelProgress';

describe('LevelProgress', () => {
  it('muestra el nivel, la barra entre umbrales y lo que falta', () => {
    render(
      <LevelProgress
        stats={{
          gameLevel: 3,
          totalPoints: 650,
          pointsForCurrentLevel: 400,
          pointsForNextLevel: 900,
        }}
      />,
    );

    expect(screen.getByText('Nivel 3')).toBeInTheDocument();
    const bar = screen.getByRole('progressbar', { name: 'Puntos para el nivel 4' });
    expect(bar).toHaveAttribute('aria-valuetext', '650 de 900 puntos');
    expect(bar.firstElementChild).toHaveStyle({ width: '50%' });
    expect(screen.getByText(/para el nivel 4/)).toHaveTextContent(
      'Faltan 250 ⭐puntos para el nivel 4',
    );
  });

  it('usa el singular cuando falta un punto', () => {
    render(
      <LevelProgress
        stats={{ gameLevel: 1, totalPoints: 99, pointsForCurrentLevel: 0, pointsForNextLevel: 100 }}
      />,
    );

    expect(screen.getByText(/para el nivel 2/)).toHaveTextContent(
      'Falta 1 ⭐punto para el nivel 2',
    );
  });
});
