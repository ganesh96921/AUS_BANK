# ---- Build stage -----------------------------------------------------------
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml ./
COPY src ./src
RUN mvn -q -B -DskipTests clean package

# ---- Runtime stage ---------------------------------------------------------
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/target/*.jar app.jar
# Render/Railway/Fly inject $PORT; the app reads it via application.yml.
EXPOSE 8088
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
