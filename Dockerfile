# Multi-stage .NET 11 container for Arawkopotchi.
FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src
COPY ["PixelPet.csproj", "./"]
RUN dotnet restore "PixelPet.csproj"
COPY . .
RUN dotnet publish "PixelPet.csproj" -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS final
WORKDIR /app
COPY --from=build /app/publish .
ENV ASPNETCORE_ENVIRONMENT=Production
ENV PORT=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "PixelPet.dll"]
