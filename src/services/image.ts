// Prepara a foto antes do envio: reduz o lado maior para 1920 px e converte para JPEG.
//
// NÃO existe limite de tamanho para a foto que você escolhe: uma foto de 40 MB
// do celular vira um arquivo de poucas centenas de KB aqui no navegador, então o
// envio é rápido, o site carrega rápido e o limite de armazenamento do Supabase
// não é problema. (O Netlify não participa do envio: a foto vai direto ao Supabase.)

export async function prepareImage(file: File, maxSide = 1920, quality = 0.86): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error(`"${file.name}" não é uma imagem.`);
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(
      `Não consegui abrir "${file.name}". Use JPG, PNG ou WebP (fotos HEIC do iPhone: exporte como JPG ou escolha "Mais compatível" na câmera).`
    );
  }

  try {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Não foi possível processar a imagem.');
    ctx.fillStyle = '#ffffff'; // PNG transparente vira fundo branco no JPEG
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);

    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    // Libera a memória do canvas (importante ao enviar dezenas de fotos seguidas)
    canvas.width = 0;
    canvas.height = 0;
    if (!blob) throw new Error(`Falha ao converter "${file.name}".`);
    return blob;
  } finally {
    bitmap.close();
  }
}
