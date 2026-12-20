# Stage 1: build the jar (same base images as the HMS backend)
FROM maven:3.9.6-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src ./src
RUN mvn -q -B clean package -DskipTests

# Stage 2: run
FROM eclipse-temurin:21-jre
WORKDIR /app
# All hospitals on this deployment run in India; the database itself stores UTC timestamps.
ENV TZ=Asia/Kolkata
RUN useradd --system --no-create-home medraw && mkdir -p /data/blobs && chown -R medraw /data
VOLUME /data
COPY --from=build /app/target/medraw-*.jar app.jar
USER medraw
EXPOSE 8080
# Memory caps sized for a shared VPS, in line with the HMS backend. Raise -Xmx if boards get large.
ENTRYPOINT ["java", "-Xmx320m", "-XX:MaxMetaspaceSize=160m", "-XX:ReservedCodeCacheSize=64m", "-XX:+UseContainerSupport", "-XX:+ExitOnOutOfMemoryError", "-Duser.timezone=Asia/Kolkata", "-jar", "app.jar"]
