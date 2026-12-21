
FROM eclipse-temurin:21-jdk

ARG PMD_VERSION=7.10.0

USER root

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    curl unzip ca-certificates && \
    rm -rf /var/lib/apt/lists/*

RUN curl -fL --retry 3 \
    "https://github.com/pmd/pmd/releases/download/pmd_releases%2F${PMD_VERSION}/pmd-dist-${PMD_VERSION}-bin.zip" \
    -o /tmp/pmd.zip && \
    unzip -q /tmp/pmd.zip -d /opt && \
    mv /opt/pmd-bin-${PMD_VERSION} /opt/pmd && \
    rm /tmp/pmd.zip

ENV PATH="/opt/pmd/bin:${PATH}"

WORKDIR /tmp

USER 65534:65534

ENTRYPOINT ["/opt/pmd/bin/pmd"]

CMD ["--version"]
