FROM node:20-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive
ENV NODE_ENV=production
ENV PORT=5000

# Headless LibreOffice Impress + Poppler (pdftoppm/pdfinfo) + unzip + Office-compatible fonts
# Preserves 100% exact visual design of uploaded PowerPoint (.pptx/.ppt) and PDF slide decks
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-impress-nogui \
    poppler-utils \
    unzip \
    fontconfig \
    fonts-liberation \
    fonts-dejavu-core \
    fonts-crosextra-carlito \
    fonts-crosextra-caladea \
    ca-certificates \
  && fc-cache -f \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy root package.json (supports Railway UI `npm start`) + install backend dependencies only
COPY package.json ./package.json
COPY server/package.json ./server/package.json
RUN npm --prefix server install --omit=dev --no-audit --no-fund --legacy-peer-deps

# Copy server code and fallback SEO files
COPY server ./server
COPY client/public/sitemap.xml ./client/public/sitemap.xml
COPY client/public/robots.txt ./client/public/robots.txt

EXPOSE 5000
CMD ["node", "server/index.js"]
