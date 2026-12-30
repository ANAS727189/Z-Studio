# Stage 1: Build
FROM node:22-alpine AS builder

WORKDIR /app
COPY client/ ./client/
COPY Compiler/src ./Compiler/src
WORKDIR /app/client
ARG VITE_API_BASE_URL=http://localhost:7000
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm ci && npm run build

# Stage 2: Serve with nginx
FROM nginx:alpine

COPY --from=builder /app/client/dist /usr/share/nginx/html
# Send unknown paths to index.html so client-side routes survive a refresh.
RUN sed -i 's|index  index.html index.htm;|index index.html;\n        try_files $uri $uri/ /index.html;|' /etc/nginx/conf.d/default.conf

EXPOSE 80
