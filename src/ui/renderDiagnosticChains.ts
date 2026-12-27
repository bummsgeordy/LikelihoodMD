import { chainPathFinalProbability, type DiagnosticChainPath, type DiagnosticChainViewModel } from '../app/diagnosticChains';
import { formatPercent } from '../lib/calculations';

const decisionLabels = {
  stop: 'Beenden',
  continue: 'Weiter untersuchen',
  clarify: 'Klären',
  urgent: 'Dringlich'
};

function resultLabel(path: DiagnosticChainPath): string {
  const first = path.firstResultLabel === 'positiv' ? 'Test 1 positiv' : 'Test 1 negativ';
  if (path.secondResultLabel == null) return `${first} → stoppen`;
  const second = path.secondResultLabel === 'positiv' ? 'Test 2 positiv' : 'Test 2 negativ';
  return `${first} → ${second}`;
}

function pathNoteKey(path: DiagnosticChainPath): string {
  const first = path.firstResultLabel === 'positiv' ? 'pos' : 'neg';
  if (path.secondResultLabel == null) return `${first}-stop`;
  const second = path.secondResultLabel === 'positiv' ? 'pos' : 'neg';
  return `${first}-${second}`;
}

export function renderDiagnosticChains(
  container: HTMLElement,
  viewModels: DiagnosticChainViewModel[],
  startPretestProbability: number
): void {
  container.textContent = '';
  if (viewModels.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'muted';
    empty.textContent = 'Für diese Erkrankung und dieses Setting ist noch keine kuratierte Diagnostikkette hinterlegt.';
    container.append(empty);
    return;
  }

  viewModels.forEach(viewModel => {
    const card = document.createElement('article');
    card.className = 'chain-card';

    const heading = document.createElement('div');
    heading.className = 'chain-heading';
    const title = document.createElement('h3');
    title.textContent = viewModel.chain.label;
    const status = document.createElement('span');
    status.className = 'badge badge-warning';
    status.textContent = viewModel.chain.reviewStatus === 'reviewed' ? 'Fachlich geprüft' : 'Fachliche Freigabe offen';
    heading.append(title, status);

    const description = document.createElement('p');
    description.className = 'muted';
    description.textContent = viewModel.chain.description + (viewModel.paths.length ? ` Start-Prätest: ${formatPercent(startPretestProbability)}.` : ' Klinischer Ablauf, keine gemeinsame Posttestberechnung.');

    const stages = document.createElement('ol');
    stages.className = 'chain-stages';
    viewModel.stages.forEach(stage => {
      const item = document.createElement('li');
      item.textContent = stage.label;
      stages.append(item);
    });

    const table = document.createElement('table');
    table.className = 'chain-table';
    const head = document.createElement('thead');
    const headRow = document.createElement('tr');
    ['Pfad', 'Posttestwahrscheinlichkeit nach Test 1', 'Posttestwahrscheinlichkeit nach Test 2'].forEach(label => {
      const cell = document.createElement('th');
      cell.textContent = label;
      headRow.append(cell);
    });
    head.append(headRow);
    const body = document.createElement('tbody');
    viewModel.paths.forEach(path => {
      const row = document.createElement('tr');
      const finalProbability = chainPathFinalProbability(path);
      const note = path.note ?? viewModel.chain.pathNotes?.[pathNoteKey(path)];
      const pathCell = document.createElement('td');
      const pathLabel = document.createElement('strong');
      pathLabel.textContent = resultLabel(path);
      pathCell.append(pathLabel);
      if (note) {
        const noteElement = document.createElement('small');
        noteElement.className = 'muted chain-path-note';
        noteElement.textContent = note;
        pathCell.append(noteElement);
      }
      const firstCell = document.createElement('td');
      firstCell.textContent = formatPercent(path.intermediateProbability);
      const secondCell = document.createElement('td');
      secondCell.textContent = path.status === 'stopped'
        ? 'nicht durchgeführt'
        : formatPercent(finalProbability);
      row.classList.toggle('chain-path-stopped', path.status === 'stopped');
      row.append(pathCell, firstCell, secondCell);
      body.append(row);
    });
    table.append(head, body);

    const limitations = document.createElement('p');
    limitations.className = 'chain-limitations';
    limitations.textContent = `Grenzen: ${viewModel.chain.limitations}`;

    card.append(heading, description, stages);
    if (viewModel.paths.length) card.append(table);
    const decisions = document.createElement('ul');
    decisions.className = 'chain-decisions';
    for (const decision of viewModel.chain.decisions ?? []) {
      const item = document.createElement('li');
      item.className = `status-${decision.status}`;
      const state = document.createElement('strong');
      state.className = 'status-name';
      state.textContent = decisionLabels[decision.status];
      const label = document.createElement('strong');
      label.textContent = decision.when;
      const text = document.createElement('p');
      text.textContent = decision.action;
      item.append(state, label, text);
      decisions.append(item);
    }
    card.append(decisions, limitations);
    const sources = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = `Profile und Quellen (${viewModel.sources.length})`;
    sources.append(summary);
    for (const stage of viewModel.stages) {
      const profile = document.createElement('p');
      profile.textContent = `${stage.test.name}: ${stage.profile.label}`;
      sources.append(profile);
    }
    for (const source of viewModel.sources) {
      if (!/^https?:\/\//.test(source.url)) continue;
      const p = document.createElement('p');
      const link = document.createElement('a');
      link.href = source.url;
      link.textContent = `${source.title} (${source.year})`;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      p.append(link, ' ', source.note);
      sources.append(p);
    }
    card.append(sources);
    container.append(card);
  });
}
