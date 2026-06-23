# —— 构建 ——
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
# 后端地址可在构建期用 --build-arg VITE_RECALL_API 覆盖；默认生产 recall-api。
ARG VITE_RECALL_API=https://recall-api.focus.beer
ENV VITE_RECALL_API=$VITE_RECALL_API
RUN npm run build

# —— 运行（nginx 托管静态产物）——
FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
