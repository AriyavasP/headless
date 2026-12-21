FROM golang:1.26 AS gotool
FROM node:24-slim AS nodetool

FROM jenkins/jenkins:lts-jdk21

USER root

COPY --from=gotool /usr/local/go /usr/local/go
COPY --from=nodetool /usr/local/bin/node /usr/local/bin/node
COPY --from=nodetool /usr/local/lib/node_modules /usr/local/lib/node_modules

RUN ln -s ../lib/node_modules/npm/bin/npm-cli.js /usr/local/bin/npm \
 && ln -s ../lib/node_modules/npm/bin/npx-cli.js /usr/local/bin/npx

RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl gnupg git openssh-client jq php-cli gcc libc6-dev \
 && install -m 0755 -d /etc/apt/keyrings \
 && . /etc/os-release \
 && curl -fsSL "https://download.docker.com/linux/$ID/gpg" -o /etc/apt/keyrings/docker.asc \
 && chmod a+r /etc/apt/keyrings/docker.asc \
 && echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/$ID $VERSION_CODENAME stable" > /etc/apt/sources.list.d/docker.list \
 && apt-get update \
 && apt-get install -y --no-install-recommends docker-ce-cli docker-compose-plugin \
 && rm -rf /var/lib/apt/lists/*

# allow cloning the read-only mounted local repo
RUN git config --system --add safe.directory '*'

ENV PATH="/usr/local/go/bin:${PATH}"

# add Playwright Chromium for e2e runs
ARG PLAYWRIGHT_VERSION=1.65.1
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers
RUN npx --yes playwright@${PLAYWRIGHT_VERSION} install --with-deps chromium && chmod -R a+rX /opt/pw-browsers && rm -rf /var/lib/apt/lists/* /root/.npm

USER jenkins

COPY --chown=jenkins:jenkins plugins.txt /usr/share/jenkins/ref/plugins.txt
RUN jenkins-plugin-cli --plugin-file /usr/share/jenkins/ref/plugins.txt

ENV JAVA_OPTS="-Djenkins.install.runSetupWizard=false"
ENV CASC_JENKINS_CONFIG=/casc/jenkins.yaml

RUN node -v && npm -v && go version && php -v | head -n1 && docker --version && docker compose version && git --version
