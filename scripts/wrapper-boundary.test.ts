import { readFileSync } from 'node:fs';
import * as ts from 'typescript';
import { expect, test } from 'vitest';

// Inspect property reads, ignoring comments and strings that document the boundary.
test.each([
  'grid-react/src/DataGrid.tsx',
  'grid-vue/src/DataGrid.ts',
  'grid-angular/src/DataGridComponent.ts',
  'grid-blazor/src/index.ts',
  ...['react', 'vue', 'angular', 'blazor'].map(name => 'grid-' + name + '/src/gridBindings.ts'),
])('%s stays on the public grid API', file => {
  const source = readFileSync(new URL('../packages/' + file, import.meta.url), 'utf8');
  const tree = ts.createSourceFile(file, source, ts.ScriptTarget.Latest);
  const accesses: string[] = [];
  function visit(node: ts.Node): void {
    const key = ts.isPropertyAccessExpression(node) ? node.name
      : ts.isElementAccessExpression(node) ? node.argumentExpression : undefined;
    if (key && (ts.isIdentifier(key) || ts.isStringLiteral(key))
      && (key.text === 'shadowRoot' || key.text === 'renderRoot')) {
      accesses.push(node.getText(tree));
    }
    ts.forEachChild(node, visit);
  }
  visit(tree);
  expect(accesses).toEqual([]);
});
