FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev
COPY src/ ./src/
COPY data/ ./data/
RUN mkdir -p /app/config
EXPOSE 3001
CMD ["node", "src/server.js"]
