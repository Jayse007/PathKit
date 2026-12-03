import { describe, expect, it } from 'vitest';
import indexHtml from '../index.html?raw';

// Task 25.7, Requirement 14.11: the selected Part's button stays pinned at the top of the Inspector.
// The test reads index.html as text, the same way test/inventory-thumbnail-style.test.ts does.
// The sticky element is the h4.part-heading (the parent of the button), not the button.

function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = new RegExp(`${escaped}\\s*\\{([^}]*)\\}`).exec(indexHtml);
  if (match === null) throw new Error(`index.html check: the "${selector}" rule was not found`);
  return match[1]!.replace(/\s+/g, ' ').trim();
}

describe('pinned Part heading', () => {
  it('.part-heading--open has the sticky rule with the exact values', () => {
    expect(ruleBody('.part-heading--open')).toBe(
      'position: sticky; top: -4px; z-index: 1; background: var(--panel); box-shadow: 0 -6px 0 var(--panel);',
    );
  });

  it('there is only one .part-heading--open rule', () => {
    expect(indexHtml.match(/\.part-heading--open\s*\{/g)?.length).toBe(1);
  });

  it('no .part-button rule is sticky', () => {
    const rules = indexHtml.match(/[^{}]*\.part-button[^{}]*\{[^}]*\}/g) ?? [];
    for (let i = 0; i < rules.length; i++) {
      if (/position:\s*sticky/.test(rules[i]!)) {
        throw new Error(`index.html check: .part-button rule ${i} is sticky: ${rules[i]!.trim()}`);
      }
    }
    expect(rules.length).toBeGreaterThan(0);
  });
});
