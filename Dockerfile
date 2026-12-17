# syntax=docker/dockerfile:1

# 1. Build the web app.
FROM node:26-alpine AS web
WORKDIR /src
COPY package.json package-lock.json ./
COPY frontend/package.json frontend/
RUN npm ci --workspace frontend --include-workspace-root=false
COPY frontend/ frontend/
RUN npm run build --workspace frontend

# 2. Build and publish the API.
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS api
WORKDIR /src
COPY backend/global.json backend/Directory.Build.props backend/Directory.Packages.props backend/
COPY backend/src/Pinmark.Api/Pinmark.Api.csproj backend/src/Pinmark.Api/packages.lock.json backend/src/Pinmark.Api/
RUN dotnet restore backend/src/Pinmark.Api --locked-mode
COPY .editorconfig ./
COPY backend/src/ backend/src/
RUN dotnet publish backend/src/Pinmark.Api --no-restore --configuration Release --output /app -p:UseAppHost=false

# 3. Runtime: the ASP.NET runtime only, running as the image's non-root "app" user.
FROM mcr.microsoft.com/dotnet/aspnet:11.0-alpine
WORKDIR /app
COPY --from=api /app ./
COPY --from=web /src/frontend/dist ./wwwroot
USER $APP_UID
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=3 \
  CMD wget -qO- http://localhost:8080/health/live || exit 1
ENTRYPOINT ["dotnet", "Pinmark.Api.dll"]
