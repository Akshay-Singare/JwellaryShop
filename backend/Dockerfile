# Stage 1: Build Spring Boot JAR (Java 21 + exact Maven version via wrapper)
FROM eclipse-temurin:21-jdk-alpine AS build
WORKDIR /app

# Required by Maven Wrapper (only-script mode) on Alpine
RUN apk add --no-cache curl unzip

COPY pom.xml .
COPY .mvn .mvn
COPY mvnw .
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw && ./mvnw -B dependency:go-offline

COPY src src
RUN ./mvnw -B clean package -DskipTests

# Stage 2: Lightweight Java 21 runtime
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN mkdir -p public/photos public/reports
COPY --from=build /app/target/*.jar app.jar

EXPOSE 8080

# Render injects PORT dynamically; keep memory container-aware for free/small instances
ENTRYPOINT ["sh", "-c", "java -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -Dserver.port=${PORT:-8080} -jar app.jar"]
