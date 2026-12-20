export class Cache {
  #items = new Map();

  constructor(max = 5000) {
    this.max = max;
  }

  set(key, value, ttlMs) {
    this.#items.delete(key);
    this.#items.set(key, { value, expires: Date.now() + ttlMs });
    if (this.#items.size > this.max) {
      this.#items.delete(this.#items.keys().next().value);
    }
  }

  get(key) {
    const item = this.#items.get(key);
    if (!item) return undefined;
    this.#items.delete(key);
    if (item.expires <= Date.now()) return undefined;
    this.#items.set(key, item);
    return item.value;
  }

  delete(key) {
    this.#items.delete(key);
  }

  clear() {
    this.#items.clear();
  }

  get size() {
    return this.#items.size;
  }
}
