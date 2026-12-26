import HintLabelRegistry from '../../src/content_scripts/common/hintLabelRegistry.js';

describe('HintLabelRegistry', () => {
    let registry;
    let visible;

    beforeEach(() => {
        registry = new HintLabelRegistry('asdfgqwertzxcvb');
        visible = new Set();
    });

    function element(id) {
        const node = document.createElement('a');
        node.href = '/' + id;
        node.dataset.id = id;
        document.body.appendChild(node);
        visible.add(node);
        return node;
    }

    const isInViewport = (node) => visible.has(node);

    it('keeps labels attached to elements when candidate order changes', () => {
        const first = element('first');
        const second = element('second');
        const third = element('third');

        expect(registry.reconcile([first, second, third], isInViewport))
            .toEqual(['A', 'S', 'D']);
        expect(registry.reconcile([third, first, second], isInViewport))
            .toEqual(['D', 'A', 'S']);
    });

    it('retains an assignment while an element remains visible but is temporarily absent from candidates', () => {
        const link = element('link');
        expect(registry.reconcile([link], isInViewport)).toEqual(['A']);

        expect(registry.reconcile([], isInViewport)).toEqual([]);
        expect(registry.get(link)).toBe('A');

        expect(registry.reconcile([link], isInViewport)).toEqual(['A']);
    });

    it('releases a departed element label and gives it to a newly visible element', () => {
        const departed = element('departed');
        const survivor = element('survivor');
        expect(registry.reconcile([departed, survivor], isInViewport))
            .toEqual(['A', 'S']);

        visible.delete(departed);
        const entrant = element('entrant');
        expect(registry.reconcile([survivor, entrant], isInViewport))
            .toEqual(['S', 'A']);
    });

    it('does not renumber existing labels when the candidate set grows past the single-label range', () => {
        const nodes = Array.from({length: 16}, (_, index) => element(String(index)));
        const firstLabels = registry.reconcile(nodes.slice(0, 14), isInViewport);

        expect(firstLabels).toEqual(['A', 'S', 'D', 'F', 'G', 'Q', 'W', 'E', 'R', 'T', 'Z', 'X', 'C', 'V']);
        const expandedLabels = registry.reconcile(nodes, isInViewport);

        expect(expandedLabels.slice(0, 14)).toEqual(firstLabels);
        expect(expandedLabels[14]).toBe('BA');
        expect(expandedLabels[15]).toBe('BS');
    });

    it('generates labels with no prefix collisions', () => {
        const nodes = Array.from({length: 80}, (_, index) => element(String(index)));
        const labels = registry.reconcile(nodes, isInViewport);

        for (let i = 0; i < labels.length; i++) {
            for (let j = i + 1; j < labels.length; j++) {
                expect(labels[i].startsWith(labels[j]) || labels[j].startsWith(labels[i])).toBe(false);
            }
        }
    });

    it('releases detached elements even when their last geometry is otherwise visible', () => {
        const detached = element('detached');
        expect(registry.reconcile([detached], isInViewport)).toEqual(['A']);
        detached.remove();
        const entrant = element('entrant');

        expect(registry.reconcile([entrant], isInViewport)).toEqual(['A']);
        expect(registry.get(detached)).toBeUndefined();
    });
});
