'use strict';

const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];
const LADO_MAIOR = 841.89; // altura de um A4 em pontos: o maior lado de cada página
const LADO_MINIATURA = 480;
const MAX_PIXELS = 16_000_000; // limite de canvas do Safari no iPhone

const $ = (id) => document.getElementById(id);
const lista = $('lista');
const aviso = $('aviso');
let paginas = []; // { id, arquivo, miniatura, giro }
let proximoId = 1;
let ocupado = false;

const ICONES = {
  antes: '<path d="m15 5-7 7 7 7"/>',
  girar: '<path d="M20 11a8 8 0 1 0-2.3 6.3M20 4v7h-7"/>',
  remover: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  depois: '<path d="m9 5 7 7-7 7"/>',
};

function mostrarAviso(texto, neutro = false) {
  aviso.textContent = texto;
  aviso.classList.toggle('neutro', neutro);
}

/* ---------- leitura das imagens ---------- */

function abrirImagem(arquivo) {
  return new Promise((ok, falha) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => ok({ img, fechar: () => URL.revokeObjectURL(url) });
    img.onerror = () => { URL.revokeObjectURL(url); falha(new Error('imagem inválida')); };
    img.src = url;
  });
}

// O navegador já aplica a orientação EXIF ao desenhar no canvas.
async function desenhar(arquivo, fatorPara) {
  const { img, fechar } = await abrirImagem(arquivo);
  try {
    const escala = Math.min(1, fatorPara(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * escala));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * escala));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    fechar();
  }
}

const paraBlob = (canvas, tipo, qualidade) => new Promise((ok, falha) =>
  canvas.toBlob((b) => (b ? ok(b) : falha(new Error('falha ao converter'))), tipo, qualidade));

async function criarMiniatura(arquivo) {
  const canvas = await desenhar(arquivo, (w, h) => LADO_MINIATURA / Math.max(w, h));
  return URL.createObjectURL(await paraBlob(canvas, 'image/png'));
}

async function adicionar(arquivos) {
  if (ocupado || !arquivos.length) return;
  definirOcupado(true);
  const recusados = [];
  for (const [i, arquivo] of arquivos.entries()) {
    mostrarAviso(`Abrindo ${i + 1} de ${arquivos.length}…`, true);
    try {
      if (!TIPOS.includes(arquivo.type)) throw new Error('formato');
      paginas.push({ id: String(proximoId++), arquivo, miniatura: await criarMiniatura(arquivo), giro: 0 });
    } catch {
      recusados.push(arquivo.name);
    }
  }
  definirOcupado(false);
  mostrarAviso(recusados.length
    ? `Não foi possível abrir: ${recusados.join(', ')}. Use imagens JPG, PNG ou WebP.` : '');
}

/* ---------- lista de páginas ---------- */

function botao(acao, rotulo, desativado = false) {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.acao = acao;
  b.title = rotulo;
  b.setAttribute('aria-label', rotulo);
  b.disabled = desativado;
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONES[acao]}</svg>`;
  return b;
}

function renderizar() {
  lista.replaceChildren(...paginas.map((p, i) => {
    const li = document.createElement('li');
    li.dataset.id = p.id;

    const numero = document.createElement('span');
    numero.className = 'numero';
    numero.textContent = i + 1;

    const quadro = document.createElement('div');
    quadro.className = 'quadro';
    const img = document.createElement('img');
    img.src = p.miniatura;
    img.alt = `Página ${i + 1}`;
    img.style.transform = `rotate(${p.giro}deg)`;
    quadro.append(img);

    const nome = document.createElement('p');
    nome.className = 'arquivo';
    nome.textContent = p.arquivo.name;

    const acoes = document.createElement('div');
    acoes.className = 'acoes';
    acoes.append(
      botao('antes', `Mover página ${i + 1} para trás`, ocupado || i === 0),
      botao('girar', `Girar página ${i + 1}`, ocupado),
      botao('remover', `Remover página ${i + 1}`, ocupado),
      botao('depois', `Mover página ${i + 1} para frente`, ocupado || i === paginas.length - 1),
    );
    li.append(numero, quadro, nome, acoes);
    return li;
  }));

  const n = paginas.length;
  $('painel').hidden = $('barra').hidden = n === 0;
  $('contagem').textContent = n === 1 ? '1 página' : `${n} páginas`;
  document.body.classList.toggle('tem-paginas', n > 0);
}

function definirOcupado(valor) {
  ocupado = valor;
  for (const id of ['escolher', 'limpar', 'gerar']) $(id).disabled = valor;
  ordenavel.option('disabled', valor);
  renderizar();
}

lista.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || ocupado) return;
  const li = b.closest('li');
  const i = paginas.findIndex((p) => p.id === li.dataset.id);
  const pagina = paginas[i];
  const { acao } = b.dataset;

  if (acao === 'girar') { // sem recriar a lista, para animar o giro
    pagina.giro += 90;
    li.querySelector('img').style.transform = `rotate(${pagina.giro}deg)`;
    return;
  }
  if (acao === 'remover') {
    URL.revokeObjectURL(pagina.miniatura);
    paginas.splice(i, 1);
  } else {
    const j = acao === 'antes' ? i - 1 : i + 1;
    [paginas[i], paginas[j]] = [paginas[j], paginas[i]];
  }
  renderizar();
  // Mantém o foco do teclado na página movida (ou na vizinha da removida).
  const alvo = acao === 'remover' ? lista.children[Math.min(i, paginas.length - 1)]
    : lista.querySelector(`[data-id="${pagina.id}"]`);
  const foco = alvo?.querySelector(`[data-acao="${acao}"]:not(:disabled)`) || alvo?.querySelector('[data-acao="girar"]');
  (foco || $('escolher')).focus();
});

const ordenavel = new Sortable(lista, {
  handle: '.quadro',
  animation: 150,
  delay: 180,
  delayOnTouchOnly: true,
  touchStartThreshold: 5,
  ghostClass: 'fantasma',
  onEnd() {
    const ordem = [...lista.children].map((li) => li.dataset.id);
    paginas.sort((a, b) => ordem.indexOf(a.id) - ordem.indexOf(b.id));
    renderizar();
  },
});

/* ---------- geração do PDF ---------- */

// Orientação EXIF de um JPEG (1 a 8); 1 quando não há.
function orientacaoExif(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  try {
    let p = 2;
    while (p + 4 < v.byteLength && v.getUint8(p) === 0xff) {
      const marcador = v.getUint8(p + 1);
      if (marcador === 0xda) break;
      if (marcador === 0xe1 && v.getUint32(p + 4) === 0x45786966) {
        const tiff = p + 10;
        const le = v.getUint16(tiff) === 0x4949;
        const ifd = tiff + v.getUint32(tiff + 4, le);
        const total = v.getUint16(ifd, le);
        for (let i = 0; i < total; i++) {
          const item = ifd + 2 + i * 12;
          if (v.getUint16(item, le) === 0x0112) return v.getUint16(item + 8, le) || 1;
        }
      }
      p += 2 + v.getUint16(p + 2);
    }
  } catch { /* EXIF corrompido: segue sem orientação */ }
  return 1;
}

const GIRO_EXIF = { 1: 0, 3: 180, 6: 90, 8: 270 };

// JPG e PNG entram no PDF com os bytes originais, sem perder qualidade.
async function incorporar(pdf, arquivo) {
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  try {
    if (arquivo.type === 'image/jpeg') {
      const giro = GIRO_EXIF[orientacaoExif(bytes)];
      if (giro !== undefined) return { imagem: await pdf.embedJpg(bytes), giro };
    } else if (arquivo.type === 'image/png') {
      return { imagem: await pdf.embedPng(bytes), giro: 0 };
    }
  } catch { /* arquivo fora do padrão: redesenha abaixo */ }

  const canvas = await desenhar(arquivo, (w, h) => Math.sqrt(MAX_PIXELS / (w * h)));
  // Fundo branco sob áreas transparentes, já que JPEG não tem transparência.
  const ctx = canvas.getContext('2d');
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const jpg = await paraBlob(canvas, 'image/jpeg', 0.93);
  return { imagem: await pdf.embedJpg(await jpg.arrayBuffer()), giro: 0 };
}

async function gerarPdf(titulo) {
  const pdf = await PDFLib.PDFDocument.create();
  pdf.setTitle(titulo);
  for (const [i, p] of paginas.entries()) {
    mostrarAviso(`Montando página ${i + 1} de ${paginas.length}…`, true);
    await new Promise((r) => setTimeout(r)); // deixa a tela atualizar
    let item;
    try {
      item = await incorporar(pdf, p.arquivo);
    } catch {
      throw new Error(`Não foi possível incluir "${p.arquivo.name}". Remova essa página e tente de novo.`);
    }
    const { imagem, giro } = item;
    const escala = LADO_MAIOR / Math.max(imagem.width, imagem.height);
    const width = imagem.width * escala;
    const height = imagem.height * escala;
    const pagina = pdf.addPage([width, height]);
    pagina.drawImage(imagem, { x: 0, y: 0, width, height });
    pagina.setRotation(PDFLib.degrees((giro + p.giro) % 360));
  }
  return new Blob([await pdf.save()], { type: 'application/pdf' });
}

$('barra').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (ocupado || !paginas.length) return;
  const nome = $('nome').value.trim().replace(/\.pdf$/i, '').replace(/[\\/:*?"<>|]/g, '-') || 'imagens';
  definirOcupado(true);
  try {
    const url = URL.createObjectURL(await gerarPdf(nome));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${nome}.pdf`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    mostrarAviso('PDF pronto. Confira nos seus downloads.', true);
  } catch (erro) {
    mostrarAviso(erro.message);
  } finally {
    definirOcupado(false);
  }
});

/* ---------- entradas: botão, arrastar e colar ---------- */

$('escolher').addEventListener('click', () => $('arquivos').click());
$('arquivos').addEventListener('change', (e) => {
  const arquivos = [...e.target.files];
  e.target.value = ''; // permite escolher o mesmo arquivo de novo
  adicionar(arquivos);
});
$('limpar').addEventListener('click', () => {
  paginas.forEach((p) => URL.revokeObjectURL(p.miniatura));
  paginas = [];
  mostrarAviso('');
  renderizar();
  $('escolher').focus();
});

const trazArquivos = (e) => e.dataTransfer?.types.includes('Files');
addEventListener('dragover', (e) => {
  if (!trazArquivos(e)) return;
  e.preventDefault();
  document.body.classList.add('soltando');
});
addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('soltando'); });
addEventListener('drop', (e) => {
  if (!trazArquivos(e)) return;
  e.preventDefault();
  document.body.classList.remove('soltando');
  adicionar([...e.dataTransfer.files]);
});
addEventListener('paste', (e) => {
  const arquivos = [...(e.clipboardData?.files || [])];
  if (arquivos.length) { e.preventDefault(); adicionar(arquivos); }
});
