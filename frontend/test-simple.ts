import { ObjectiveEngine } from './src/engine/ObjectiveEngine';
const project = { id: 'test', currentPhase: 1, status: 'active', phases: [{ phaseNumber: 1, phaseName: 'Production', tasks: [{ id: '1', label: 'T1', completed: false }, { id: '2', label: 'T2', completed: true }] }] };
const rA = ObjectiveEngine.deriveFromProjectWithVault(project, ['final-audio', 'lyrics-doc'], [{ subtype: 'lyrics-doc' }]);
console.log('Case A:', rA.objective, rA.nextAction, rA.status);
const rB = ObjectiveEngine.deriveFromProjectWithVault(project, ['final-audio', 'lyrics-doc'], [{ subtype: 'lyrics-doc' }, { subtype: 'final-audio' }]);
console.log('Case B:', rB.objective, rB.nextAction, rB.status);
const rC = ObjectiveEngine.deriveFromProjectWithVault(project, ['cover-art'], []);
console.log('Case C:', rC.objective, rC.nextAction, rC.status);
