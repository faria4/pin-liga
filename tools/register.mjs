// Faz o import 'three' apontar para o stub vazio quando o jogo roda no Node.
import { register } from 'node:module';
register('data:text/javascript,' + encodeURIComponent(`
export async function resolve(spec, ctx, next) {
  if (spec === 'three') return { url: ${JSON.stringify(new URL('./three-stub.mjs', import.meta.url).href)}, shortCircuit: true };
  return next(spec, ctx);
}`));
