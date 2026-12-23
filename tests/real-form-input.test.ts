import { describe, expect, it } from 'vitest';
import {
  contactInquirySchema,
  parsePropertySearch,
  propertySearchSchema,
  sellerSubmissionSchema,
} from '@/lib/validation/public';

/**
 * What a browser actually sends.
 *
 * A form posts EVERY field it contains, and a field left blank arrives as an
 * empty string rather than being absent. Tests that only ever passed tidy
 * objects missed that, and the result was a sell form nobody could submit
 * without filling in every box marked optional.
 */

const blankSellerForm = {
  website: '',
  sellerName: 'Ayesha Memon',
  sellerPhone: '0300 1234567',
  sellerEmail: '',
  preferredContact: 'WHATSAPP',
  type: 'HOUSE',
  purpose: 'SALE',
  areaId: '',
  addressLine: '',
  expectedPrice: '',
  areaValue: '240',
  areaUnit: 'SQ_YD',
  bedrooms: '',
  bathrooms: '',
  floors: '',
  description: '',
};

describe('the sell form with only its required fields filled in', () => {
  it('is accepted', () => {
    const result = sellerSubmissionSchema.safeParse(blankSellerForm);
    expect(result.error?.issues ?? []).toEqual([]);
  });

  it('stores a blank number as "not given", never as zero', () => {
    const parsed = sellerSubmissionSchema.parse(blankSellerForm);
    expect(parsed.bedrooms).toBeUndefined();
    expect(parsed.expectedPrice).toBeUndefined();
    expect(parsed.sellerEmail).toBeUndefined();
  });
});

describe('the contact form with the optional email left blank', () => {
  it('is accepted', () => {
    const result = contactInquirySchema.safeParse({
      website: '',
      kind: 'CONTACT',
      name: 'Bilal',
      phone: '03001234567',
      email: '',
      message: '',
    });
    expect(result.error?.issues ?? []).toEqual([]);
  });
});

describe('phone numbers as people type them', () => {
  const base = { website: '', kind: 'CONTACT', name: 'Bilal' };

  it.each([
    ['0300 1234567', '+923001234567'],
    ['0300-1234567', '+923001234567'],
    ['+92 300 123 4567', '+923001234567'],
    ['0092 300 1234567', '+923001234567'],
    ['3001234567', '+923001234567'],
    ['(0300) 1234567', '+923001234567'],
  ])('accepts %s and stores one format', (typed, stored) => {
    expect(contactInquirySchema.parse({ ...base, phone: typed }).phone).toBe(stored);
  });

  it.each(['12345', '0211234567', '0300 12345678', 'call me'])('rejects %s', (typed) => {
    expect(contactInquirySchema.safeParse({ ...base, phone: typed }).success).toBe(false);
  });
});

describe('search links used by the site navigation', () => {
  it('understands the lowercase type in /buy?type=house', () => {
    expect(parsePropertySearch({ type: 'house' }, 'SALE').type).toBe('HOUSE');
  });

  it('drops one bad parameter and keeps the good ones', () => {
    const filters = parsePropertySearch(
      { type: 'castle', minPrice: 'lots', bedrooms: '3', sort: 'price_asc' },
      'SALE',
    );
    expect(filters.type).toBeUndefined();
    expect(filters.minPrice).toBeUndefined();
    expect(filters.bedrooms).toBe(3);
    expect(filters.sort).toBe('price_asc');
  });

  it('treats blank parameters as absent', () => {
    const filters = parsePropertySearch({ minPrice: '', bedrooms: '', area: '' }, 'RENT');
    expect(filters.minPrice).toBeUndefined();
    expect(filters.bedrooms).toBeUndefined();
    expect(filters.area).toBeUndefined();
  });

  it('reads verifiedOnly=false as false', () => {
    expect(parsePropertySearch({ verifiedOnly: 'false' }, 'SALE').verifiedOnly).toBeFalsy();
    expect(parsePropertySearch({ verifiedOnly: 'true' }, 'SALE').verifiedOnly).toBe(true);
  });

  it('puts a reversed price range the right way round', () => {
    const filters = parsePropertySearch({ minPrice: '900', maxPrice: '100' }, 'SALE');
    expect([filters.minPrice, filters.maxPrice]).toEqual([100, 900]);
  });

  it('cannot be talked into another purpose by the query string', () => {
    expect(parsePropertySearch({ purpose: 'RENT' }, 'SALE').purpose).toBe('SALE');
  });

  it('still refuses oversized pages', () => {
    expect(parsePropertySearch({ perPage: '5000' }, 'SALE').perPage).toBe(12);
    expect(propertySearchSchema.safeParse({ purpose: 'SALE', perPage: 5000 }).success).toBe(false);
  });
});
