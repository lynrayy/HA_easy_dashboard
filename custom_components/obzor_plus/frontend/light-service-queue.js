export function serializeLightServiceCall(previous, invoke, onError) {
    return previous
        .then(() => invoke())
        .then(() => undefined)
        .catch(onError);
}
