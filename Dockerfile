FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Prevent npm timeouts and peer-dependency stalls
RUN npm config set fetch-retries 5 \
    && npm config set fetch-retry-mintimeout 20000 \
    && npm config set fetch-retry-maxtimeout 120000 \
    && npm install --legacy-peer-deps --no-audit --no-fund

# Copy the rest of your project files
COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev"]
