// Mide en la foto, píxel por píxel, cuánto es planta viva y cuánto suelo expuesto.
// Complementa la lectura de Meta: la IA dice qué cultivo y qué pasa; esto cuenta TODO el suelo
// visible (entre surcos, manchones) y da una cobertura medida en vez de estimada. No dibuja nada.
// Corre en el navegador, sin API. Es una clasificación por color: sirve para fotos a cielo
// abierto de lotes; con sombras fuertes o paja muy clara puede confundir algo de suelo y rastrojo.

export interface MedicionSuelo {
  coberturaPct: number; // planta viva sobre el terreno visible
  sueloPct: number; // suelo expuesto sobre el terreno visible
}

const ANCHO = 320; // resolución de trabajo: alcanza para ver surcos y es instantáneo

export async function medirSuelo(src: string): Promise<MedicionSuelo | null> {
  try {
    const img = await new Promise<HTMLImageElement>((ok, err) => {
      const i = new Image();
      i.crossOrigin = "anonymous";
      i.onload = () => ok(i);
      i.onerror = err;
      i.src = src;
    });
    const w = ANCHO;
    const h = Math.round((img.naturalHeight / img.naturalWidth) * ANCHO);
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, w, h);
    const datos = ctx.getImageData(0, 0, w, h);
    const px = datos.data;
    // 1) Clasificar cada píxel: 0 = no se sabe / cielo, 1 = planta viva, 2 = suelo.
    const clase = new Uint8Array(w * h);
    for (let k = 0, i = 0; k < clase.length; k++, i += 4) {
      const r = px[i], g = px[i + 1], b = px[i + 2];
      const suma = r + g + b;
      const brillo = suma / 3;
      if (brillo < 18 || brillo > 215) continue; // muy oscuro o quemado: no se puede saber
      // Cromaticidad verde: proporción de verde en el color, independiente de la luz.
      // Calibrado con fotos de lotes: hoja viva ≥ 0,385 (también en sombra); tierra 0,32-0,37.
      const gc = g / suma;
      if (gc >= 0.385 && g > b) clase[k] = 1;
      // Tierra (clara u oscura): cálida o neutra, sin verde dominante. El cielo (azul o gris frío) queda afuera.
      else if (gc < 0.375 && r >= b + 4 && r >= g * 0.85) clase[k] = 2;
    }

    // 2) Horizonte: primera fila que ya es lote (mucho terreno). Arriba de eso hay cielo, árboles o
    //    galpones, que no son suelo del lote aunque tengan color tierra.
    let horizonte = 0;
    for (let y = 0; y < h; y++) {
      let t = 0;
      for (let x = 0; x < w; x++) if (clase[y * w + x]) t++;
      if (t >= w * 0.6) {
        horizonte = y;
        break;
      }
    }

    // 3) Contar solo debajo del horizonte.
    let verde = 0;
    let suelo = 0;
    for (let k = horizonte * w; k < clase.length; k++) {
      if (clase[k] === 1) verde++;
      else if (clase[k] === 2) suelo++;
    }
    const terreno = verde + suelo;
    if (terreno < w * h * 0.08) return null; // casi no hay terreno visible: no es una foto de lote
    return { coberturaPct: Math.round((verde / terreno) * 100), sueloPct: Math.round((suelo / terreno) * 100) };
  } catch {
    return null;
  }
}
