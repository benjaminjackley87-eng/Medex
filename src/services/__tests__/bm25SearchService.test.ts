import { describe, it, expect, vi, beforeEach } from 'vitest';
import { searchECGPattern } from '../bm25SearchService';
import { storage } from '../storageService';

vi.mock('../storageService', () => ({
  storage: {
    getAllECGPatterns: vi.fn(),
  }
}));

// We also need to mock graphQueryEngine since it's imported in bm25SearchService
vi.mock('../graphQueryEngine', () => ({
  graphQueryEngine: {
    searchNodes: vi.fn(),
  }
}));

describe('bm25SearchService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('searchECGPattern', () => {
    it('should return null when storage.getAllECGPatterns rejects', async () => {
      vi.mocked(storage.getAllECGPatterns).mockRejectedValue(new Error('Storage error'));

      const result = await searchECGPattern('test query');

      expect(storage.getAllECGPatterns).toHaveBeenCalled();
      expect(result).toBeNull();
    });

    it('should return null when storage.getAllECGPatterns returns empty array', async () => {
      vi.mocked(storage.getAllECGPatterns).mockResolvedValue([]);

      const result = await searchECGPattern('test query');

      expect(storage.getAllECGPatterns).toHaveBeenCalled();
      expect(result).toBeNull();
    });
  });
});
