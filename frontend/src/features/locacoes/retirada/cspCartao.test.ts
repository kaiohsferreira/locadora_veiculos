import configuracao from '../../../../vercel.json?raw';
import { expect, it } from 'vitest';

it('CSP libera só as origens adicionais oficiais e preserva restrições e Google', () => {
  const config = JSON.parse(configuracao);
  const politica: string = config.headers[0].headers.find((item: { key: string }) => item.key === 'Content-Security-Policy').value;
  expect(politica).toContain("script-src 'self' https://accounts.google.com/gsi/client https://sdk.mercadopago.com;");
  expect(politica).toContain('frame-src https://accounts.google.com/gsi/ https://secure-fields.mercadopago.com https://api-static.mercadopago.com/secure-fields https://api-static.mercadopago.com/secure-fields/;');
  for (const regra of ["object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'"]) expect(politica).toContain(regra);
  expect(politica).not.toContain('*.mercadopago');
  expect(politica).not.toContain('https://api-static.mercadopago.com;');
  expect(politica.split('script-src ')[1].split(';')[0]).not.toContain('api-static.mercadopago.com');
  expect(politica).not.toContain("script-src 'self' 'unsafe-inline'");
});
