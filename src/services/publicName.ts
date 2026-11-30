// Por privacidade, sugere só "Nome S." a partir do nome completo do cadastro.
// O admin pode editar antes de publicar.
export const suggestPublicName = (full: string): string => {
  const clean = full.replace(/"[^"]*"/g, ' ').replace(/\s+/g, ' ').trim();
  const parts = clean.split(' ');
  if (parts.length <= 1) return clean;
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
};
