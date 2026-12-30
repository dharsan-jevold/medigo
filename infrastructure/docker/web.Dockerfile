FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/admin-web/package.json apps/admin-web/package.json
COPY apps/pharmacy-web/package.json apps/pharmacy-web/package.json
COPY apps/customer-web/package.json apps/customer-web/package.json
COPY apps/delivery-web/package.json apps/delivery-web/package.json
COPY apps/mobile/customer/package.json apps/mobile/customer/package.json
COPY apps/mobile/delivery/package.json apps/mobile/delivery/package.json
COPY packages/shared-types/package.json packages/shared-types/package.json
RUN npm ci
COPY . .
ARG VITE_GOOGLE_WEB_CLIENT_ID=""
ENV VITE_GOOGLE_WEB_CLIENT_ID=$VITE_GOOGLE_WEB_CLIENT_ID
RUN npm run build --workspace @medigo/admin-web --workspace @medigo/pharmacy-web --workspace @medigo/customer-web --workspace @medigo/delivery-web

FROM nginx:1.27-alpine
COPY infrastructure/docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/admin-web/dist /usr/share/nginx/html/admin
COPY --from=build /app/apps/pharmacy-web/dist /usr/share/nginx/html/pharmacy
COPY --from=build /app/apps/customer-web/dist /usr/share/nginx/html/customer
COPY --from=build /app/apps/delivery-web/dist /usr/share/nginx/html/delivery
RUN printf '<!doctype html><meta http-equiv="refresh" content="0;url=/admin/">' > /usr/share/nginx/html/index.html
EXPOSE 80 443
