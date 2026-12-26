/**
 * Keeps hint labels attached to DOM elements for the lifetime of a Hints session.
 *
 * The final configured character is reserved as an extension prefix. This gives
 * the allocator an infinite prefix-free sequence without ever having to rename
 * a label that is already visible (or that is still reserved by an on-screen
 * element that is temporarily not hintable).
 */
export default class HintLabelRegistry {
    constructor(characters) {
        const alphabet = Array.from(new Set(Array.from(characters.toUpperCase())));
        this.extensionPrefix = alphabet.pop();
        this.singleCharacters = alphabet;
        this.labelsByElement = new WeakMap();
        this.elementsByLabel = new Map();
        this.releasedLabels = [];
        this.nextLabelIndex = 0;
    }

    reconcile(elements, isInViewport) {
        // Keep assignments for every connected on-screen element, not merely
        // the candidates returned by this particular clickability scan.
        for (const [label, element] of this.elementsByLabel) {
            if (element.isConnected === false || !isInViewport(element)) {
                this.elementsByLabel.delete(label);
                this.labelsByElement.delete(element);
                this.releasedLabels.push(label);
            }
        }

        return elements.map((element) => this.getOrAllocate(element));
    }

    get(element) {
        return this.labelsByElement.get(element);
    }

    getOrAllocate(element) {
        const existing = this.labelsByElement.get(element);
        if (existing) {
            return existing;
        }

        const label = this.releasedLabels.length > 0
            ? this.releasedLabels.shift()
            : this.nextLabel();

        if (!label) {
            return null;
        }

        this.labelsByElement.set(element, label);
        this.elementsByLabel.set(label, element);
        return label;
    }

    releaseAll() {
        this.labelsByElement = new WeakMap();
        this.elementsByLabel.clear();
        this.releasedLabels = [];
        this.nextLabelIndex = 0;
    }

    nextLabel() {
        if (this.singleCharacters.length === 0) {
            // A one-character alphabet cannot encode an unbounded prefix-free
            // set. It can still label one target without inventing new keys.
            if (this.nextLabelIndex === 0) {
                this.nextLabelIndex++;
                return this.extensionPrefix;
            }
            return null;
        }

        if (this.nextLabelIndex < this.singleCharacters.length) {
            return this.singleCharacters[this.nextLabelIndex++];
        }

        const extensionIndex = this.nextLabelIndex - this.singleCharacters.length;
        const suffix = this.singleCharacters[extensionIndex % this.singleCharacters.length];
        const depth = Math.floor(extensionIndex / this.singleCharacters.length) + 1;
        this.nextLabelIndex++;
        return this.extensionPrefix.repeat(depth) + suffix;
    }
}
