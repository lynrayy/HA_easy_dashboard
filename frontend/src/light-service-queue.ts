export function serializeLightServiceCall(
  previous: Promise<void>,
  invoke: () => Promise<unknown>,
  onError: (error: unknown) => void
): Promise<void> {
  return previous
    .then(() => invoke())
    .then(() => undefined)
    .catch(onError);
}
