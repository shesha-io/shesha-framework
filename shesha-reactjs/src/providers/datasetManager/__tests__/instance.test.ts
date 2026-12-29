import { DatasetManagerInstance } from '../instance';
import { IDatasetInstance } from '../../dataTable/models';
import { IRegisterDatasetPayload } from '../models';

const makeDataset = (marker = 'dataset'): IDatasetInstance => ({ marker }) as unknown as IDatasetInstance;

const makePayload = (id: string, dataset: IDatasetInstance = makeDataset()): IRegisterDatasetPayload => ({
  id,
  name: `Dataset ${id}`,
  dataset,
});

describe('DatasetManagerInstance', () => {
  describe('construction', () => {
    it('stores id and parent and initializes empty collections', () => {
      const parent = new DatasetManagerInstance('parent');
      const manager = new DatasetManagerInstance('child', parent);

      expect(manager.id).toBe('child');
      expect(manager.getParent()).toBe(parent);
      expect(manager.getDatasets()).toEqual([]);
      expect(manager.getLocalDatasets('all')).toEqual([]);
      expect(manager.getLocalDatasets('full')).toEqual([]);
    });

    it('has no parent by default', () => {
      expect(new DatasetManagerInstance('root').getParent()).toBeUndefined();
    });
  });

  describe('registerDatasetOnce / getDataset', () => {
    it('registers a dataset and returns it by id', () => {
      const manager = new DatasetManagerInstance('m');
      const payload = makePayload('ds-1');

      manager.registerDatasetOnce(payload);

      const descriptor = manager.getDataset('ds-1');
      expect(descriptor).toBeDefined();
      expect(descriptor?.id).toBe('ds-1');
      expect(descriptor?.name).toBe('Dataset ds-1');
      expect(descriptor?.dataset).toBe(payload.dataset);
    });

    it('does not overwrite an already registered dataset with the same id', () => {
      const manager = new DatasetManagerInstance('m');
      const first = makePayload('ds-1', makeDataset('first'));
      const second = makePayload('ds-1', makeDataset('second'));

      manager.registerDatasetOnce(first);
      manager.registerDatasetOnce(second);

      expect(manager.getDataset('ds-1')?.dataset).toBe(first.dataset);
      expect(manager.getDatasets()).toHaveLength(1);
    });

    it('returns undefined for an unknown id', () => {
      expect(new DatasetManagerInstance('m').getDataset('missing')).toBeUndefined();
    });
  });

  describe('unregisterDataset', () => {
    it('removes the dataset so getDataset returns undefined', () => {
      const manager = new DatasetManagerInstance('m');
      const payload = makePayload('ds-1');
      manager.registerDatasetOnce(payload);

      manager.unregisterDataset(payload);

      expect(manager.getDataset('ds-1')).toBeUndefined();
      expect(manager.getDatasets()).toHaveLength(0);
    });

    it('does nothing for an unknown id', () => {
      const manager = new DatasetManagerInstance('m');
      expect(() => manager.unregisterDataset(makePayload('missing'))).not.toThrow();
    });
  });

  describe('subscriptions', () => {
    it('notifies subscribers registered for the dataset id on registerDatasetOnce', () => {
      const manager = new DatasetManagerInstance('m');
      const handler = vi.fn();
      manager.subscribe('ds-1', handler);

      manager.registerDatasetOnce(makePayload('ds-1'));

      expect(handler).toHaveBeenCalledTimes(1);
    });

    it('does not notify subscribers of other ids', () => {
      const manager = new DatasetManagerInstance('m');
      const handler = vi.fn();
      manager.subscribe('ds-2', handler);

      manager.registerDatasetOnce(makePayload('ds-1'));

      expect(handler).not.toHaveBeenCalled();
    });

    it('stops notifying after the unsubscribe function returned by subscribe is called', () => {
      const manager = new DatasetManagerInstance('m');
      const handler = vi.fn();
      const unsubscribe = manager.subscribe('ds-1', handler);

      unsubscribe();
      manager.registerDatasetOnce(makePayload('ds-1'));

      expect(handler).not.toHaveBeenCalled();
    });

    it('supports multiple subscribers for the same id', () => {
      const manager = new DatasetManagerInstance('m');
      const first = vi.fn();
      const second = vi.fn();
      manager.subscribe('ds-1', first);
      manager.subscribe('ds-1', second);

      manager.registerDatasetOnce(makePayload('ds-1'));

      expect(first).toHaveBeenCalledTimes(1);
      expect(second).toHaveBeenCalledTimes(1);
    });

    it('notifies each handler once even when subscribed to several notified ids', () => {
      const manager = new DatasetManagerInstance('m');
      const handler = vi.fn();
      manager.subscribe('ds-1', handler);
      manager.subscribe('ds-2', handler);

      manager.notifySubscribers(['ds-1', 'ds-2']);

      expect(handler).toHaveBeenCalledTimes(1);
    });
  });

  describe('scoped lookup and notifications', () => {
    it('resolves repeated table IDs inside each form and avoids ambiguous fallback', () => {
      const root = new DatasetManagerInstance('root');
      const first = new DatasetManagerInstance('first', root);
      const second = new DatasetManagerInstance('second', root);
      root.registerManagerOnce(first);
      root.registerManagerOnce(second);
      const firstTable = makePayload('table');
      const secondTable = makePayload('table');
      first.registerDatasetOnce(firstTable);
      second.registerDatasetOnce(secondTable);

      expect(first.getDataset('table')?.dataset).toBe(firstTable.dataset);
      expect(second.getDataset('table')?.dataset).toBe(secondTable.dataset);
      expect(root.getDataset('table')).toBeUndefined();
    });

    it('updates a child subscriber on ancestor registration and removal', () => {
      const root = new DatasetManagerInstance('root');
      const child = new DatasetManagerInstance('child', root);
      const table = makePayload('table');
      const lookup = vi.fn(() => child.getDataset('table')?.dataset);
      child.subscribe('table', lookup);

      root.registerDatasetOnce(table);
      root.unregisterDataset(table);

      expect(lookup.mock.results.map(({ value }) => value)).toEqual([table.dataset, undefined]);
    });

    it('updates other scopes when attaching or removing a manager with a dataset', () => {
      const root = new DatasetManagerInstance('root');
      const first = new DatasetManagerInstance('first', root);
      const second = new DatasetManagerInstance('second', root);
      root.registerManagerOnce(first);
      const table = makePayload('table');
      second.registerDatasetOnce(table);
      const lookup = vi.fn(() => first.getDataset('table')?.dataset);
      first.subscribe('table', lookup);

      root.registerManagerOnce(second);
      root.unregisterManager(second);

      expect(lookup.mock.results.map(({ value }) => value)).toEqual([table.dataset, undefined]);
    });
  });

  describe('managers', () => {
    it('registers a child manager once and ignores duplicates by id', () => {
      const parent = new DatasetManagerInstance('parent');
      const childA = new DatasetManagerInstance('child-a');
      const childADuplicate = new DatasetManagerInstance('child-a');

      parent.registerManagerOnce(childA);
      parent.registerManagerOnce(childADuplicate);

      childA.registerDatasetOnce(makePayload('nested-ds'));

      const names = parent.getLocalDatasets('full').map((d) => d.id);
      expect(names).toContain('nested-ds');
    });

    it('removes a manager on unregisterManager', () => {
      const parent = new DatasetManagerInstance('parent');
      const child = new DatasetManagerInstance('child');
      child.registerDatasetOnce(makePayload('nested-ds'));

      parent.registerManagerOnce(child);
      expect(parent.getLocalDatasets('full').map((d) => d.id)).toContain('nested-ds');

      parent.unregisterManager(child);
      expect(parent.getLocalDatasets('full').map((d) => d.id)).not.toContain('nested-ds');
    });

    it('unregisterManager ignores unknown managers', () => {
      const parent = new DatasetManagerInstance('parent');
      expect(() => parent.unregisterManager(new DatasetManagerInstance('unknown'))).not.toThrow();
    });
  });

  describe('getLocalDatasets / getDatasets', () => {
    it("'all' returns only datasets registered directly on this manager", () => {
      const parent = new DatasetManagerInstance('parent');
      const child = new DatasetManagerInstance('child');
      parent.registerDatasetOnce(makePayload('local-ds'));
      child.registerDatasetOnce(makePayload('child-ds'));
      parent.registerManagerOnce(child);

      expect(parent.getLocalDatasets('all').map((d) => d.id)).toEqual(['local-ds']);
    });

    it("'full' includes datasets from registered child managers", () => {
      const parent = new DatasetManagerInstance('parent');
      const child = new DatasetManagerInstance('child');
      const grandchild = new DatasetManagerInstance('grandchild');

      parent.registerDatasetOnce(makePayload('local-ds'));
      child.registerDatasetOnce(makePayload('child-ds'));
      grandchild.registerDatasetOnce(makePayload('grandchild-ds'));

      child.registerManagerOnce(grandchild);
      parent.registerManagerOnce(child);

      const ids = parent.getLocalDatasets('full').map((d) => d.id).sort();
      expect(ids).toEqual(['child-ds', 'grandchild-ds', 'local-ds']);
    });

    it('getDatasets includes datasets from the parent chain', () => {
      const grandparent = new DatasetManagerInstance('grandparent');
      const parent = new DatasetManagerInstance('parent', grandparent);
      const child = new DatasetManagerInstance('child', parent);

      // the constructor only stores the parent pointer - registration is explicit,
      // same as useDatasetManagerRegister does at runtime
      grandparent.registerManagerOnce(parent);
      parent.registerManagerOnce(child);

      grandparent.registerDatasetOnce(makePayload('gp-ds'));
      parent.registerDatasetOnce(makePayload('p-ds'));
      child.registerDatasetOnce(makePayload('c-ds'));

      const ids = child.getDatasets().map((d) => d.id).sort();
      expect(ids).toEqual(['c-ds', 'gp-ds', 'p-ds']);
    });
  });
});
