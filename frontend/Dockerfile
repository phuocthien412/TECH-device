FROM node:22-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Build-time env cho Vite
# Default to empty string for relative paths (simpler for Nginx proxy)
ARG VITE_FILE_BASE_URL=""
ENV VITE_FILE_BASE_URL=${VITE_FILE_BASE_URL}

RUN npm run build

FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx/default.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
