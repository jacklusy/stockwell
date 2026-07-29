export type ResultOk<T> = { readonly ok: true; readonly value: T };
export type ResultErr<E> = { readonly ok: false; readonly error: E };
export type Result<T, E = Error> = ResultOk<T> | ResultErr<E>;

export const ok = <T>(value: T): ResultOk<T> => ({ ok: true, value });
export const err = <E>(error: E): ResultErr<E> => ({ ok: false, error });

export function isOk<T, E>(result: Result<T, E>): result is ResultOk<T> {
  return result.ok;
}

export function isErr<T, E>(result: Result<T, E>): result is ResultErr<E> {
  return !result.ok;
}
