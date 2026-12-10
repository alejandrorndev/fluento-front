import { Link, type LinkProps } from 'react-router';
import { buttonClasses, type ButtonVariant } from './button-classes';

type ButtonLinkProps = LinkProps & {
  variant?: ButtonVariant;
  className?: string;
};

/** Enlace de navegación con aspecto de botón. */
export function ButtonLink({ variant = 'primary', className = '', ...props }: ButtonLinkProps) {
  return <Link className={buttonClasses(variant, className)} {...props} />;
}
