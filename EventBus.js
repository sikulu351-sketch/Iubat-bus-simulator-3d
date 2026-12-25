// Tiny publish/subscribe hub. Systems talk through this instead of importing
// each other. Event names are listed in AGENTS.md.
export class EventBus {
  #handlers = new Map();

  on(name, handler) {
    if (!this.#handlers.has(name)) this.#handlers.set(name, new Set());
    this.#handlers.get(name).add(handler);
    return () => this.#handlers.get(name).delete(handler);
  }

  emit(name, payload) {
    this.#handlers.get(name)?.forEach((handler) => handler(payload));
  }
}
