import { render } from '@testing-library/react';
import App from '@/App';

describe('App', () => {
  it('se renderiza sin errores', () => {
    const { container } = render(<App />);
    expect(container.querySelector('main')).toBeInTheDocument();
  });
});
