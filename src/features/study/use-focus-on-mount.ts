import { useEffect, useRef } from 'react';

/**
 * Lleva el foco al elemento al montarlo, para que Enter (o las teclas del ejercicio)
 * funcionen sin tener que buscar el control con el ratón.
 */
export function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  return ref;
}
