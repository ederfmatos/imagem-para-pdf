# Imagem para PDF

Site que junta imagens JPG, PNG e WebP em um único PDF, direto no navegador. Nenhum arquivo é enviado para servidor.

**Usar:** https://ederfmatos.github.io/imagem-para-pdf/

- Escolha vários arquivos, arraste ou cole
- Reordene, gire e remova páginas
- JPG e PNG entram sem recompressão; WebP é convertido para JPEG
- A orientação das fotos de celular (EXIF) é respeitada

## Rodar localmente

HTML, CSS e JavaScript puros, sem build:

```sh
python3 -m http.server 8000
```

O GitHub Pages publica a branch `main`.

Bibliotecas em `vendor/`: [pdf-lib](https://github.com/Hopding/pdf-lib) 1.17.1 e [SortableJS](https://github.com/SortableJS/Sortable) 1.15.7, ambas MIT.
