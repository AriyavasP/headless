// CI only: check, build and publish images. Deploying is a separate, manual job (CD).
//
// Needs on Jenkins: the Docker Pipeline plugin and an agent (label "docker") that can run Docker.
// Image push is skipped unless REGISTRY is set (see the parameters below) and the credentials exist.
// Nothing secret lives in this file: the registry login is a Jenkins credential.

pipeline {
  agent none

  options {
    timeout(time: 30, unit: 'MINUTES')
    disableConcurrentBuilds(abortPrevious: true)
    buildDiscarder(logRotator(numToKeepStr: '30'))
    timestamps()
  }

  environment {
    NEXT_TELEMETRY_DISABLED = '1'
    // e.g. registry.example.com/rea ; empty = build images but do not push
    REGISTRY = "${params.REGISTRY}"
    REGISTRY_CREDENTIALS = 'registry-login'
  }

  parameters {
    string(name: 'REGISTRY', defaultValue: '', description: 'Image registry path, e.g. registry.example.com/rea. Empty: do not push images.')
  }

  stages {
    stage('Checks') {
      parallel {
        stage('Frontend') {
          agent { docker { image 'node:24-alpine'; label 'docker'; args '-e HOME=/tmp' } }
          steps {
            sh 'npm ci --no-audit --no-fund'
            sh 'npm run typecheck'
            sh 'npm test'
            sh 'npm run build'
          }
        }

        stage('Backend') {
          agent { label 'docker' }
          steps {
            script {
              docker.image('postgres:17-alpine').withRun('-e POSTGRES_USER=rea -e POSTGRES_PASSWORD=ci-password -e POSTGRES_DB=postgres') { db ->
                docker.image('golang:1.26-alpine').inside("--link ${db.id}:postgres -e HOME=/tmp -e CGO_ENABLED=1") {
                  dir('backend') {
                    // the race detector needs a C toolchain
                    sh 'apk add --no-cache build-base postgresql17-client >/dev/null'
                    sh 'for i in $(seq 1 30); do pg_isready -h postgres -U rea -d postgres && break; sleep 1; done'
                    sh 'go vet ./...'
                    sh 'test -z "$(gofmt -l .)" || { gofmt -l .; exit 1; }'
                    withEnv(['REA_TEST_DATABASE_URL=postgres://rea:ci-password@postgres:5432/postgres?sslmode=disable']) {
                      sh 'go test -race -count=1 ./...'
                    }
                    sh 'go build ./cmd/server'
                  }
                }
              }
            }
          }
        }
      }
    }

    stage('Images') {
      // main and release tags only; pull requests and other branches stop after the checks
      when {
        anyOf {
          branch 'main'
          buildingTag()
        }
      }
      agent { label 'docker' }
      steps {
        script {
          def tag = env.TAG_NAME ?: "sha-${env.GIT_COMMIT}"
          def backend = docker.build("rea-backend:${tag}", 'backend')
          def web = docker.build("rea-web:${tag}", '.')

          if (env.REGISTRY?.trim()) {
            docker.withRegistry("https://${env.REGISTRY.split('/')[0]}", env.REGISTRY_CREDENTIALS) {
              [['backend', backend], ['web', web]].each { name, image ->
                sh "docker tag ${image.id} ${env.REGISTRY}/${name}:${tag}"
                sh "docker push ${env.REGISTRY}/${name}:${tag}"
                if (env.BRANCH_NAME == 'main') {
                  sh "docker tag ${image.id} ${env.REGISTRY}/${name}:latest"
                  sh "docker push ${env.REGISTRY}/${name}:latest"
                }
              }
            }
          } else {
            echo 'REGISTRY is empty: images were built but not pushed.'
          }
        }
      }
    }
  }
}
