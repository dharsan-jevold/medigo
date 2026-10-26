FROM node:22-alpine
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
RUN npm run db:generate && npm run build
RUN mkdir -p /var/medigo/uploads && chown -R node:node /var/medigo/uploads
USER node
ENV NODE_ENV=production
CMD ["npm", "run", "start", "--workspace", "@medigo/api"]
