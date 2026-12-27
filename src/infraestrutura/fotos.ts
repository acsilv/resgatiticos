export const reduzirUrlFoto = (url: string) =>
  url?.includes("images.unsplash.com")
    ? url.replace(/w=\d+/, "w=360").replace(/q=\d+/, "q=65")
    : url;
const limiteOtimizado = 950 * 1024;

function converter(canvas: HTMLCanvasElement, qualidade: number) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (foto) => {
        if (foto?.type === "image/webp") resolve(foto);
        else
          reject(
            new Error(
              "Este navegador não conseguiu converter a foto para WebP.",
            ),
          );
      },
      "image/webp",
      qualidade,
    );
  });
}

function comoDataUrl(foto: Blob) {
  return new Promise<string>((resolve, reject) => {
    const leitor = new FileReader();
    leitor.onload = () => resolve(String(leitor.result));
    leitor.onerror = () =>
      reject(new Error("Não foi possível preparar a foto."));
    leitor.readAsDataURL(foto);
  });
}

export async function comprimirFoto(arquivo: File): Promise<string> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(arquivo.type))
    throw new Error("Selecione uma imagem JPG, PNG ou WebP.");
  if (arquivo.size > 30 * 1024 * 1024)
    throw new Error("Escolha uma imagem com até 30 MB.");
  const caminho = URL.createObjectURL(arquivo);
  const imagem = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      imagem.onload = () => resolve();
      imagem.onerror = () =>
        reject(new Error("Não foi possível ler a imagem neste navegador."));
      imagem.src = caminho;
    });
    if (!imagem.width || !imagem.height)
      throw new Error("A imagem não tem dimensões válidas.");
    const canvas = document.createElement("canvas");
    const contexto = canvas.getContext("2d", { alpha: false });
    if (!contexto) throw new Error("Não foi possível otimizar a foto.");
    for (const lado of [1800, 1500, 1200, 1000, 800]) {
      const escala = Math.min(1, lado / Math.max(imagem.width, imagem.height));
      canvas.width = Math.max(1, Math.round(imagem.width * escala));
      canvas.height = Math.max(1, Math.round(imagem.height * escala));
      contexto.imageSmoothingEnabled = true;
      contexto.imageSmoothingQuality = "high";
      contexto.fillStyle = "#ffffff";
      contexto.fillRect(0, 0, canvas.width, canvas.height);
      contexto.drawImage(imagem, 0, 0, canvas.width, canvas.height);
      for (const qualidade of [0.88, 0.8, 0.72, 0.64]) {
        const foto = await converter(canvas, qualidade);
        if (foto.size <= limiteOtimizado) return comoDataUrl(foto);
      }
    }
    throw new Error(
      "Esta foto não coube em 1 MB com nitidez adequada. Escolha outra imagem.",
    );
  } finally {
    URL.revokeObjectURL(caminho);
  }
}
