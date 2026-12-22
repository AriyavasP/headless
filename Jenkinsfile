def cfg = [:]

pipeline {
    agent any
    options {
        timestamps()
        timeout(time: 90, unit: 'MINUTES')
        disableConcurrentBuilds()
        buildDiscarder(logRotator(numToKeepStr: '30'))
    }
    parameters {
        booleanParam(name: 'SKIP_DEPLOY', defaultValue: false, description: 'build and test only')
    }
    environment {
        NEXT_TELEMETRY_DISABLED = '1'
    }
    stages {
        stage('Prepare') {
            steps {
                checkout scm
                script {
                    def targetsData = readJSON(text: readFile('ci/targets.json'), returnPojo: true)
                    def branches = [:]
                    targetsData.branches.each { k, v -> branches[k] = v }
                    def targets = [:]
                    targetsData.targets.each { k, v ->
                        def t = [:]
                        v.each { kk, vv -> t[kk] = vv }
                        targets[k] = t
                    }
                    env.TAG = sh(script: 'git rev-parse --short=12 HEAD', returnStdout: true).trim()
                    def targetName = branches[env.BRANCH_NAME]
                    if (targetName && !params.SKIP_DEPLOY) {
                        env.TARGET = targetName
                        cfg = targets[targetName]
                        if (!cfg.host) {
                            // CI still runs; only the deploy is skipped
                            unstable("target '${targetName}' has no host in ci/targets.json, deploy skipped")
                            env.TARGET = ''
                            cfg = [:]
                        }
                    } else {
                        env.TARGET = ''
                    }
                    echo "branch=${env.BRANCH_NAME}, tag=${env.TAG}, target=${env.TARGET ?: 'CI only'}"
                }
            }
        }
        stage('CI') {
            parallel {
                stage('Frontend') {
                    steps {
                        sh 'npm ci --no-audit --no-fund'
                        sh 'npm run typecheck'
                        sh 'npm test'
                        sh 'npm run build'
                    }
                }
                stage('Backend') {
                    steps {
                        dir('backend') {
                            sh 'go vet ./...'
                            sh '''
                                if [ -n "$(gofmt -l .)" ]; then
                                    echo "gofmt needed for:"
                                    gofmt -l .
                                    exit 1
                                fi
                            '''
                            sh 'go build ./cmd/server'
                            script {
                                def pgName = "ci-pg-" + sh(script: 'echo ${BUILD_TAG} | sha1sum | cut -c1-8', returnStdout: true).trim()
                                def network = sh(script: 'docker inspect rea-jenkins --format \'{{range $k,$v := .NetworkSettings.Networks}}{{$k}}{{end}}\'', returnStdout: true).trim()
                                try {
                                    sh "docker run -d --rm --name ${pgName} --network ${network} -e POSTGRES_USER=rea -e POSTGRES_PASSWORD=ci-password -e POSTGRES_DB=postgres postgres:17-alpine"
                                    def ready = false
                                    for (int i = 0; i < 30; i++) {
                                        if (sh(script: "docker exec ${pgName} pg_isready -U rea -d postgres", returnStatus: true) == 0) {
                                            ready = true
                                            break
                                        }
                                        sleep 2
                                    }
                                    if (!ready) {
                                        error "Postgres container did not become ready in 60 seconds"
                                    }
                                    sh "REA_TEST_DATABASE_URL=postgres://rea:ci-password@${pgName}:5432/postgres?sslmode=disable go test -race -count=1 ./..."
                                } finally {
                                    sh "docker rm -f ${pgName} || true"
                                }
                            }
                        }
                    }
                }
                stage('PHP lint') {
                    steps {
                        sh '''
                            set -e
                            for f in $(find wordpress-plugin -name '*.php'); do
                                php -l "$f" > /dev/null || exit 1
                            done
                        '''
                    }
                }
            }
        }
        stage('Images') {
            when { expression { env.TARGET != '' } }
            steps {
                script {
                    def pushRegistryHost = cfg.registryPush.split('/')[0]
                    sh "docker build -t ${cfg.registryPush}/rea-backend:${env.TAG} -f backend/Dockerfile backend"
                    sh "docker build -t ${cfg.registryPush}/rea-web:${env.TAG} -f Dockerfile ."
                    if (cfg.pushCredId) {
                        withCredentials([usernamePassword(credentialsId: cfg.pushCredId, usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
                            try {
                                sh 'echo "$REG_PASS" | docker login ' + pushRegistryHost + ' -u "$REG_USER" --password-stdin'
                                sh "docker push ${cfg.registryPush}/rea-backend:${env.TAG}"
                                sh "docker push ${cfg.registryPush}/rea-web:${env.TAG}"
                            } finally {
                                sh "docker logout ${pushRegistryHost}"
                            }
                        }
                    } else {
                        sh "docker push ${cfg.registryPush}/rea-backend:${env.TAG}"
                        sh "docker push ${cfg.registryPush}/rea-web:${env.TAG}"
                    }
                    def pruneImages = { String repo ->
                        sh """
                            repo="${repo}"
                            tags=\$(docker image ls --format '{{.Tag}}' "\$repo" | sort -u)
                            count=0
                            for tag in \$tags; do count=\$((count+1)); done
                            if [ \$count -gt 5 ]; then
                                docker image ls --format '{{.Tag}} {{.CreatedAt}}' "\$repo" | sort -k2 -r | tail -n +6 | awk '{print \$1}' | while read tag; do
                                    docker image rm "\$repo:\$tag" >/dev/null || true
                                done
                            fi
                        """
                    }
                    pruneImages("${cfg.registryPush}/rea-backend")
                    pruneImages("${cfg.registryPush}/rea-web")
                }
            }
        }
        stage('Approval') {
            when { expression { env.TARGET != '' && cfg.approval } }
            steps {
                script {
                    if (cfg.notify) {
                        notifyLineSafely("REA ${env.TARGET} waiting for approval: ${env.TAG} (${env.BRANCH_NAME}) ${env.BUILD_URL}")
                    }
                    timeout(time: 2, unit: 'HOURS') {
                        input(message: "Deploy ${env.TAG} to ${env.TARGET}?", ok: 'Deploy', submitter: 'admin')
                    }
                }
            }
        }
        stage('Deploy') {
            when { expression { env.TARGET != '' } }
            steps {
                script {
                    // Paths are relative to the remote home. Never use "~": the local shell would expand it.
                    def d = "rea/${cfg.project}"
                    def ssh = "ssh -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15 ${cfg.user}@${cfg.host}"
                    def scp = "scp -o BatchMode=yes -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15"
                    sshagent(credentials: [cfg.sshCredId]) {
                        sh "$ssh 'mkdir -p ${d}'"
                        sh "$scp scripts/deploy-remote.sh docker-compose.server.yml ${cfg.user}@${cfg.host}:${d}/"
                        sh "$ssh 'chmod +x ${d}/deploy-remote.sh'"
                        withCredentials([file(credentialsId: cfg.envCredId, variable: 'ENVFILE')]) {
                            sh "$scp \"\$ENVFILE\" ${cfg.user}@${cfg.host}:${d}/.env"
                            sh "$ssh 'chmod 600 ${d}/.env'"
                        }
                        if (cfg.pullCredId) {
                            withCredentials([usernamePassword(credentialsId: cfg.pullCredId, usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
                                def pullRegistryHost = cfg.registryPull.split('/')[0]
                                def loginCmd = "echo \"\$REG_PASS\" | " + ssh + " \"docker login ${pullRegistryHost} -u '\$REG_USER' --password-stdin\""
                                sh loginCmd
                            }
                        }
                        env.DEPLOY_ATTEMPTED = 'true'
                        sh "$ssh 'cd ${d} && ./deploy-remote.sh check'"
                        sh "$ssh 'cd ${d} && PROJECT=${cfg.project} REGISTRY=${cfg.registryPull} ./deploy-remote.sh deploy ${env.TAG}'"
                    }
                }
            }
        }
    }
    post {
        success {
            script {
                if (env.DEPLOY_ATTEMPTED == 'true' && cfg && cfg.notify) {
                    try { notifyLine("REA ${env.TARGET} deploy SUCCESS: ${env.TAG} (${env.BRANCH_NAME}) ${env.BUILD_URL}") } catch (e) { echo "notify failed: ${e.message}" }
                }
            }
        }
        failure {
            script {
                if (env.DEPLOY_ATTEMPTED == 'true' && cfg && cfg.notify) {
                    try { notifyLine("REA ${env.TARGET} deploy FAILED: ${env.TAG} (${env.BRANCH_NAME}) ${env.BUILD_URL}") } catch (e) { echo "notify failed: ${e.message}" }
                }
            }
        }
        aborted {
            script {
                if (env.DEPLOY_ATTEMPTED == 'true' && cfg && cfg.notify) {
                    try { notifyLine("REA ${env.TARGET} deploy ABORTED: ${env.TAG} (${env.BRANCH_NAME}) ${env.BUILD_URL}") } catch (e) { echo "notify failed: ${e.message}" }
                }
            }
        }
    }
}

def notifyLine(String text) {
    withCredentials([string(credentialsId: 'line-channel-token', variable: 'LINE_CHANNEL_TOKEN'), string(credentialsId: 'line-target-id', variable: 'LINE_TARGET_ID')]) {
        withEnv(["MSG=${text}"]) {
            sh 'ci/notify-line.sh "$MSG"'
        }
    }
}

def notifyLineSafely(String text) {
    try {
        notifyLine(text)
    } catch (e) {
        echo "Notification failed: ${e.message}"
    }
}
