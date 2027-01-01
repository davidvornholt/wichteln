import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { buttonClass, type ButtonVariant } from './button-class';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  readonly variant?: ButtonVariant;
  readonly icon?: ReactNode;
};

export const Button = ({
  variant = 'primary',
  icon,
  className,
  children,
  type = 'button',
  ...props
}: ButtonProps) => (
  // eslint-disable-next-line react/button-has-type -- The type defaults to button.
  <button className={buttonClass(variant, className)} type={type} {...props}>
    {icon}
    {children}
  </button>
);
