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

# Install backend dependencies cleanly into /app/server/node_modules (no root workspace conflict)
COPY server/package.json ./server/package.json
RUN npm --prefix server install --omit=dev --no-audit --no-fund --legacy-peer-deps

# Copy server code and fallback SEO files
COPY server ./server
COPY client/public/sitemap.xml ./client/public/sitemap.xml
COPY client/public/robots.txt ./client/public/robots.txt

# Provide clean /app/package.json with workspaces:["server"] so Railway's
# `npm start --workspace=beaconbridge-server`, `npm start`, AND `node server/index.js` all boot cleanly!
RUN printf '{"name":"beaconbridge-academics-platform","private":true,"workspaces":["server"],"scripts":{"start":"node server/index.js","start:server":"node server/index.js"}}\n' > /app/package.json

EXPOSE 5000
CMD ["node", "server/index.js"]
