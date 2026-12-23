import { describe, expect, it } from 'vitest';
import { serialiseJsonLd } from '@/lib/json-ld';

/**
 * A seller's description is copied into the listing and then into this block.
 * If it could close the block, an approved submission would run script on a
 * public page - on the same origin as the admin panel.
 */
describe('structured data', () => {
  const hostile = 'Nice house</script><script>alert(document.cookie)</script><!--';

  it('cannot be closed early by listing text', () => {
    const output = serialiseJsonLd({ description: hostile });
    expect(output).not.toContain('<');
    expect(output.toLowerCase()).not.toContain('</script');
  });

  it('still reads back as exactly what was put in', () => {
    const data = { description: hostile, name: 'A & B', price: 45_000_000 };
    expect(JSON.parse(serialiseJsonLd(data))).toEqual(data);
  });
});
