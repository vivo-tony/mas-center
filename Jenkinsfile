// Jenkins 声明式流水线：由 GitLab CI 在默认分支校验通过后触发，负责发布和部署。
pipeline {
  agent any

  parameters {
    string(name: 'SOURCE_COMMIT', defaultValue: '', description: 'Git commit that passed GitLab CI')
  }

  environment {
    // TODO: 替换成公司私有 npm 源地址（与 .npmrc 保持一致）
    NPM_REGISTRY = 'https://npm.your-company.com/'
    // TODO: 替换成 GitLab 仓库地址；git-credential 需有 main 分支写入权限。
    GIT_REPO = 'https://gitlab.your-company.com/your-group/mas-center.git'
  }

  stages {
    stage('检出') {
      steps {
        checkout scm
        sh '''
          if [ -n "$SOURCE_COMMIT" ]; then
            git fetch origin main
            VERSION_COMMIT=$(git log --format=%H --first-parent \
              --fixed-strings --grep="chore: auto-bump packages for ${SOURCE_COMMIT} [skip ci]" \
              -n 1 origin/main)
            if [ -n "$VERSION_COMMIT" ]; then
              git checkout --detach "$VERSION_COMMIT"
            else
              git checkout --detach "$SOURCE_COMMIT"
            fi
          fi
        '''
      }
    }

    stage('安装依赖') {
      steps {
        sh 'corepack enable'
        sh 'pnpm install --frozen-lockfile'
      }
    }

    stage('构建发布产物') {
      steps { sh 'pnpm build' }
    }

    // 触发配置需忽略 [skip ci] 提交，避免版本回写提交重复触发发布。
    stage('自动升版本') {
      steps {
        withCredentials([usernamePassword(
          credentialsId: 'git-credential',
          usernameVariable: 'GIT_USER',
          passwordVariable: 'GIT_TOKEN'
        )]) {
          sh '''
            set +x
            node scripts/auto-version.mjs
            if ! git diff --quiet -- packages; then
              git config user.name "jenkins"
              git config user.email "jenkins@your-company.com"
              git add packages
              if [ -n "$SOURCE_COMMIT" ]; then
                git commit -m "chore: auto-bump packages for ${SOURCE_COMMIT} [skip ci]"
              else
                git commit -m "chore: auto-bump package patches [skip ci]"
              fi
              git push "https://${GIT_USER}:${GIT_TOKEN}@${GIT_REPO#https://}" HEAD:main
            fi
          '''
        }
      }
    }

    stage('发布到私有 npm') {
      steps {
        withCredentials([string(credentialsId: 'npm-token', variable: 'NPM_TOKEN')]) {
          // 纳入 CI 提交和本流水线自动升版本提交涉及的包。
          sh '''
            set +x
            NPM_USERCONFIG=$(mktemp)
            trap 'rm -f "$NPM_USERCONFIG"' EXIT
            NPM_AUTH_KEY=$(node -e 'const url = new URL(process.env.NPM_REGISTRY); const path = url.pathname.replace(/\\/?$/, "/"); process.stdout.write(`//${url.host}${path}:_authToken`)')
            printf '%s=%s\\n' "$NPM_AUTH_KEY" "$NPM_TOKEN" > "$NPM_USERCONFIG"
            export NPM_CONFIG_USERCONFIG="$NPM_USERCONFIG"
            if [ -n "$SOURCE_COMMIT" ]; then
              node scripts/release.mjs --changed --changed-from "${SOURCE_COMMIT}^"
            else
              node scripts/release.mjs --changed
            fi
          '''
        }
      }
    }

    stage('部署文档站') {
      steps {
        sh 'pnpm docs:build'

        withCredentials([sshUserPrivateKey(
          credentialsId: 'deploy-ssh-key',   // TODO: 在 Jenkins 里新建 SSH 免密凭据
          keyFileVariable: 'DEPLOY_KEY',
          usernameVariable: 'DEPLOY_USER'
        )]) {
          sh '''
            rsync -avz --delete \
              -e "ssh -i ${DEPLOY_KEY} -o StrictHostKeyChecking=no" \
              docs/dist/ ${DEPLOY_USER}@your-server:/var/www/mas-center/docs/
          '''
        }
      }
    }

    stage('部署 CDN 组件') {
      steps {
        // 收集各组件 UMD 产物到 cdn-output/mascenter/（依赖前面「构建」stage 已产出 dist/index.umd.js）
        sh 'node scripts/gen-cdn.mjs'

        withCredentials([sshUserPrivateKey(
          credentialsId: 'deploy-ssh-key',
          keyFileVariable: 'DEPLOY_KEY',
          usernameVariable: 'DEPLOY_USER'
        )]) {
          sh '''
            rsync -avz --delete \
              -e "ssh -i ${DEPLOY_KEY} -o StrictHostKeyChecking=no" \
              cdn-output/mascenter/ ${DEPLOY_USER}@your-server:/var/www/mascenter/
          '''
        }
      }
    }
  }
}
