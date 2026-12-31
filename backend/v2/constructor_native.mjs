import {readFileSync} from 'node:fs';
import {createContext, Script} from 'node:vm';
import {pathToFileURL} from 'node:url';
import './cabinet_assets/planner/furniture-core.mjs';
import './cabinet_assets/planner/production-notes.js';
import './cabinet_assets/planner/worktop-fixtures.mjs';
import './cabinet_assets/planner/wall-finishes.mjs';
import './cabinet_assets/planner/socket-native.mjs';
import './cabinet_assets/planner/blanks-native.mjs';
import './cabinet_assets/planner/modus-ms161.mjs';
import './cabinet_assets/planner/partition-native.mjs';
import './cabinet_assets/planner/pa02-plan.mjs';
import {requireCoupeAccess} from './cabinet_assets/planner/coupe-access.mjs';
import {nativeLiraProfiles} from './cabinet_assets/planner/wardrobe-lira-native.mjs';

const source = readFileSync(new URL('./cabinet_assets/3d.js', import.meta.url), 'utf8');

function constructorSection(name) {
  const start = `/* native-order:${name} */`;
  const end = `/* native-order:${name}-end */`;
  const first = source.indexOf(start);
  const last = source.indexOf(end);
  if (first < 0 || last <= first || source.lastIndexOf(start) !== first || source.lastIndexOf(end) !== last)
    throw new Error(`Missing or ambiguous constructor source section: ${name}`);
  return source.slice(first + start.length, last);
}

// Reuse the shipped constructor code without its browser handlers. The saved
// project is passed as data. It is never concatenated into executable source.
const exporter = new Script([
  constructorSection('catalogue'), constructorSection('template'), constructorSection('export'),
  'exportBazisProject(lira, {name, exportedAt, legacyModuleOrder, b3d:editableB3d});',
].join('\n'), {filename: 'constructor-native-export.js'});

function fail(message) { throw new Error(message); }

export async function nativeDocument({scene, name, exportedAt, materials, lightingQuotes = [], legacyModuleOrder = false, editableB3d = false}) {
  let nextQuote = 0;
  const lira = await nativeLiraProfiles(scene.items, async (path, method, {runs}) => {
    const quote = lightingQuotes[nextQuote++];
    if (path !== '/3d-assistant/lighting-estimate' || method !== 'POST' || quote?.lines.length !== runs.length ||
        runs.some((run, i) => ['label', 'system', 'length'].some(key => quote.lines[i][key] !== run[key])))
      fail('План раскроя LIRA не совпадает с сохранённым проектом.');
    return quote;
  });
  if (nextQuote !== lightingQuotes.length) fail('Лишний план раскроя LIRA.');

  const globals = Object.fromEntries(Object.entries(globalThis).filter(([key]) => key.startsWith('MF_')));
  const context = createContext({
    ...globals, state: scene, materials: new Map(Object.entries(materials)),
    name, exportedAt, lira, legacyModuleOrder, editableB3d, structuredClone, status: fail, alert: fail,
    // The exported document records models without a native source in skipped_non_bazis.
    confirm: () => true,
  }, {codeGeneration: {strings: false, wasm: false}});
  const document = exporter.runInContext(context, {timeout: 10000});
  if (typeof document !== 'string') fail('Конструктор не сформировал файл для БАЗИС.');
  return document;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const data=JSON.parse(readFileSync(0, 'utf8'));
    if(process.argv[2]==='--coupe-access')requireCoupeAccess(data);
    else if(process.argv[2]==='--check-openings')globalThis.MF_BLANKS_NATIVE.assertApprovedOpenings(data);
    else process.stdout.write(await nativeDocument(data));
  } catch (error) {
    process.stderr.write(String(error.message).slice(0, 1000));
    process.exitCode = 1;
  }
}
