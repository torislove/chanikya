FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev
COPY . .
ENV HOST=0.0.0.0
ENV DISCOVERY_PORT=5002
EXPOSE 5002
CMD ["node", "index.js"]
