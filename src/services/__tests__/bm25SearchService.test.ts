import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as bm25Service from '../bm25SearchService';
import { storage } from '../storageService';
import { graphQueryEngine } from '../graphQueryEngine';

// We can manipulate the array directly if we export a mutable array or we can just vi.mock it completely.
// Since ALL_EXAMINATIONS is a named export, we can mock it and update it via vi.mocked or just re-importing.
// We will assign values to a mock variable inside the module factory.
let mockExaminations: any[] = [];

vi.mock('../../data', () => ({
  get ALL_EXAMINATIONS() { return mockExaminations; }
}));

vi.mock('../storageService', () => ({
  storage: {
    getAllECGPatterns: vi.fn(),
    getAllRadiologyFindings: vi.fn(),
    getProtocol: vi.fn(),
    getCorrelation: vi.fn(),
    getAntibiotic: vi.fn(),
    getPathogen: vi.fn(),
    getAnaesthesiaDrug: vi.fn(),
    getAnaesthesiaDrugs: vi.fn()
  }
}));

vi.mock('../graphQueryEngine', () => ({
  graphQueryEngine: {
    searchNodes: vi.fn()
  }
}));

describe('bm25SearchService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockExaminations = [];
  });

  // Helper to generate corpus string with repeated query terms to ensure score >= BM25_THRESHOLD (2.0)
  // BM25 rewards term frequency but saturation happens.
  // With N=2, df=1, IDF = ln((2-1+0.5)/(1+0.5)+1) = ln(1.5/1.5 + 1) = ln(2) = 0.69
  // With N=10, df=1, IDF = ln((10-1+0.5)/(1+0.5)+1) = ln(9.5/1.5 + 1) = ln(7.33) = 1.99
  // To get score > 2.0, we need N to be reasonably large so IDF is high.
  const createN = (n: number) => Array.from({ length: n }).map((_, i) => ({
    id: `dummy-${i}`,
    name: `Dummy ${i}`,
    shortDescription: 'dummy description',
    keywords: ['dummy'],
    steps: []
  }));

  const createDummyExams = () => {
    // We add 40 dummy docs so N=41. This ensures IDF is high enough
    // to pass the threshold of 2.0 even with short documents.
    const dummies = createN(40);
    return dummies;
  };

  describe('searchExaminationAsCondition', () => {
    it('returns null if no query is provided or no exams exist', () => {
      mockExaminations = [];
      expect(bm25Service.searchExaminationAsCondition('')).toBeNull();
      expect(bm25Service.searchExaminationAsCondition('Heart')).toBeNull();
    });

    it('returns null if the best match score is below BM25_THRESHOLD', () => {
      mockExaminations = [
        { id: '1', name: 'Exam A', shortDescription: 'common words', keywords: [], steps: [] },
        { id: '2', name: 'Exam B', shortDescription: 'common words', keywords: [], steps: [] },
      ];
      // "uncommon" doesn't exist, score = 0
      expect(bm25Service.searchExaminationAsCondition('uncommon')).toBeNull();
    });

    it('maps and returns a ClinicalCondition when match score >= threshold', () => {
      mockExaminations = [
        ...createDummyExams(),
        {
          id: 'target',
          name: 'Cardiovascular Examination',
          shortDescription: 'Assessment of heart.',
          keywords: ['cardio', 'murmur'],
          steps: [
            {
              title: 'Auscultation',
              description: 'Listen to heart',
              category: 'Chest',
              positiveFindings: [
                { description: 'Systolic murmur' }
              ]
            }
          ]
        }
      ];

      const result = bm25Service.searchExaminationAsCondition('cardiovascular');
      expect(result).not.toBeNull();
      expect(result?.name).toBe('Cardiovascular Examination');
      expect(result?.description).toBe('Assessment of heart.');
      expect(result?.findings).toHaveLength(2); // 1 base step + 1 positive finding
      expect(result?.findings[0].sign).toBe('Auscultation');
      expect(result?.findings[1].sign).toBe('Systolic murmur');
    });
  });

  describe('searchExaminationName', () => {
    it('returns the top matching examination if score >= threshold', () => {
      mockExaminations = [
        ...createDummyExams(),
        {
          id: 'target',
          name: 'Respiratory Exam',
          shortDescription: 'Lungs assessment',
          keywords: ['wheeze'],
          steps: []
        }
      ];

      const result = bm25Service.searchExaminationName('respiratory');
      expect(result).not.toBeNull();
      expect(result?.name).toBe('Respiratory Exam');
    });
  });

  describe('searchECGPattern', () => {
    it('returns null on storage error', async () => {
      vi.mocked(storage.getAllECGPatterns).mockRejectedValueOnce(new Error('DB Error'));
      const result = await bm25Service.searchECGPattern('Atrial Fibrillation');
      expect(result).toBeNull();
    });

    it('returns null if patterns are empty', async () => {
      vi.mocked(storage.getAllECGPatterns).mockResolvedValueOnce([]);
      const result = await bm25Service.searchECGPattern('Atrial Fibrillation');
      expect(result).toBeNull();
    });

    it('returns matched pattern when score >= threshold', async () => {
      const dummies = createN(40).map((d, i) => ({ id: `d${i}`, name: `D ${i}`, category: 'A', description: 'B', clinicalSignificance: 'C', criteria: [], management: [] }));
      vi.mocked(storage.getAllECGPatterns).mockResolvedValueOnce([
        ...dummies,
        { id: 'ecg1', name: 'Atrial Fibrillation Fibrillation Fibrillation', category: 'Rhythm', description: 'Irregular', clinicalSignificance: 'Stroke risk', criteria: [], management: [] }
      ]);
      // Query with the term multiple times or a long document might still be low. We want to pass BM25_THRESHOLD (2.0)
      const result = await bm25Service.searchECGPattern('fibrillation fibrillation fibrillation');
      expect(result).not.toBeNull();
      expect(result?.name).toBe('Atrial Fibrillation Fibrillation Fibrillation');
    });
  });

  describe('searchRadiologyFinding', () => {
    it('returns null on storage error', async () => {
      vi.mocked(storage.getAllRadiologyFindings).mockRejectedValueOnce(new Error('DB Error'));
      const result = await bm25Service.searchRadiologyFinding('Consolidation');
      expect(result).toBeNull();
    });

    it('returns matched finding when score >= threshold', async () => {
      const dummies = createN(40).map((d, i) => ({ id: `d${i}`, name: `D ${i}`, modality: 'X', category: 'Y', clinicalSignificance: 'Z', keySigns: [], management: [] }));
      vi.mocked(storage.getAllRadiologyFindings).mockResolvedValueOnce([
        ...dummies,
        { id: 'rad1', name: 'Lobar Consolidation Consolidation Consolidation', modality: 'CXR', category: 'Lung', description: 'Opacification', clinicalSignificance: 'Pneumonia', keySigns: [], management: [] }
      ]);
      const result = await bm25Service.searchRadiologyFinding('consolidation consolidation consolidation');
      expect(result).not.toBeNull();
      expect(result?.name).toBe('Lobar Consolidation Consolidation Consolidation');
    });
  });

  describe('searchTherapeuticGuidance', () => {
    it('returns direct match from getProtocol', async () => {
      vi.mocked(storage.getProtocol).mockResolvedValueOnce({ condition: 'Asthma', summary: '', firstLine: [], secondLine: [], tnqSpecifics: '', monitoring: [], sources: [] });
      const result = await bm25Service.searchTherapeuticGuidance('Asthma');
      expect(result?.condition).toBe('Asthma');
      expect(storage.getProtocol).toHaveBeenCalledWith('Asthma');
    });

    it('falls back to graph node search when getProtocol fails initially', async () => {
      vi.mocked(storage.getProtocol)
        .mockResolvedValueOnce(null) // first try
        .mockResolvedValueOnce({ condition: 'COPD', summary: '', firstLine: [], secondLine: [], tnqSpecifics: '', monitoring: [], sources: [] }); // graph try
      vi.mocked(graphQueryEngine.searchNodes).mockReturnValueOnce([{ id: 'g1', name: 'COPD_Node', type: 'Condition', layer: 1, moduleId: 'm1' }]);

      const result = await bm25Service.searchTherapeuticGuidance('Bronchitis');
      expect(result?.condition).toBe('COPD');
      expect(graphQueryEngine.searchNodes).toHaveBeenCalledWith('Bronchitis');
      expect(storage.getProtocol).toHaveBeenCalledWith('COPD_Node');
    });

    it('returns null on storage error', async () => {
      vi.mocked(storage.getProtocol).mockRejectedValueOnce(new Error('Error'));
      const result = await bm25Service.searchTherapeuticGuidance('Asthma');
      expect(result).toBeNull();
    });
  });

  describe('searchClinicalCorrelation', () => {
    it('returns direct match from getCorrelation', async () => {
      vi.mocked(storage.getCorrelation).mockResolvedValueOnce({ sign: 'A', pathophysiology: '', causes: [], clinicalSignificance: '' });
      const result = await bm25Service.searchClinicalCorrelation('A');
      expect(result?.sign).toBe('A');
    });

    it('returns null on error', async () => {
      vi.mocked(storage.getCorrelation).mockRejectedValueOnce(new Error('err'));
      const result = await bm25Service.searchClinicalCorrelation('A');
      expect(result).toBeNull();
    });
  });

  describe('searchAntibiotic', () => {
    it('returns direct match', async () => {
      vi.mocked(storage.getAntibiotic).mockResolvedValueOnce({ id: 'a1', name: 'Amoxicillin', class: 'Penicillin' });
      const result = await bm25Service.searchAntibiotic('Amoxicillin');
      expect(result?.name).toBe('Amoxicillin');
    });

    it('uses aliases and returns aliased match', async () => {
      vi.mocked(storage.getAntibiotic)
        .mockResolvedValueOnce(null) // direct
        .mockResolvedValueOnce({ id: 'a2', name: 'Amoxicillin-Clavulanate', class: 'Penicillin' }); // alias

      const result = await bm25Service.searchAntibiotic(' Augmentin '); // will be lowercased and trimmed
      expect(result?.name).toBe('Amoxicillin-Clavulanate');
      expect(storage.getAntibiotic).toHaveBeenCalledWith('amoxicillin-clavulanate');
    });

    it('returns null on error', async () => {
      vi.mocked(storage.getAntibiotic).mockRejectedValueOnce(new Error('err'));
      const result = await bm25Service.searchAntibiotic('A');
      expect(result).toBeNull();
    });
  });

  describe('searchPathogen', () => {
    it('returns direct match', async () => {
      vi.mocked(storage.getPathogen).mockResolvedValueOnce({ id: 'p1', name: 'E. coli', type: 'Bacteria' });
      const result = await bm25Service.searchPathogen('E. coli');
      expect(result?.name).toBe('E. coli');
    });

    it('returns null on error', async () => {
      vi.mocked(storage.getPathogen).mockRejectedValueOnce(new Error('err'));
      const result = await bm25Service.searchPathogen('A');
      expect(result).toBeNull();
    });
  });

  describe('searchAnaesthesiaDrug', () => {
    it('returns direct match', async () => {
      vi.mocked(storage.getAnaesthesiaDrug).mockResolvedValueOnce({ name: 'Propofol', class: 'Induction', mechanism: 'GABA', dose: '2mg/kg', indications: [], sideEffects: [], contraindications: [], pearls: [] });
      const result = await bm25Service.searchAnaesthesiaDrug('Propofol');
      expect(result?.name).toBe('Propofol');
    });

    it('falls back to BM25 search if no direct match', async () => {
      vi.mocked(storage.getAnaesthesiaDrug).mockResolvedValueOnce(null);
      const dummies = createN(40).map((d, i) => ({ name: `D ${i}`, class: 'A', mechanism: 'B', dose: '1', indications: [], sideEffects: [], contraindications: [], pearls: [] }));
      vi.mocked(storage.getAnaesthesiaDrugs).mockResolvedValueOnce([
        ...dummies,
        { name: 'Ketamine Ketamine Ketamine Ketamine', class: 'Induction', mechanism: 'NMDA antagonist', dose: '1mg/kg', indications: [], sideEffects: [], contraindications: [], pearls: [] }
      ]);

      const result = await bm25Service.searchAnaesthesiaDrug('ketamine');
      expect(result).not.toBeNull();
      expect(result?.name).toBe('Ketamine Ketamine Ketamine Ketamine');
    });

    it('returns null on error', async () => {
      vi.mocked(storage.getAnaesthesiaDrug).mockRejectedValueOnce(new Error('err'));
      const result = await bm25Service.searchAnaesthesiaDrug('A');
      expect(result).toBeNull();
    });
  });
});
