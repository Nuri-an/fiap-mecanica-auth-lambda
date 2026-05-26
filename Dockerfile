# Lambda-compatible container image for AWS Lambda runtime
FROM node:20-alpine3.19

# Set working directory
WORKDIR ${LAMBDA_TASK_ROOT:=/var/task}

# Copy built Lambda function
COPY dist/index.js ./index.js

# Install AWS Lambda runtime interface client
RUN npm install aws-lambda-ric --save

# Set the CMD to your handler (AWS Lambda will invoke this)
ENTRYPOINT [ "/var/task/node_modules/aws-lambda-ric/index.js" ]
CMD [ "index.handler" ]
