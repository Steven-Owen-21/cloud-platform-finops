"""Generate request flow diagram for Cloud Platform FinOps."""

import os
from diagrams import Diagram, Edge
from diagrams.onprem.client import Client
from diagrams.aws.network import ALB
from diagrams.aws.compute import ECS, Fargate, Lambda, ECR
from diagrams.aws.database import Dynamodb
from diagrams.aws.storage import S3
from diagrams.aws.management import Cloudwatch
from diagrams.aws.integration import SNS
from diagrams.onprem.ci import GithubActions

# Output path relative to project root
script_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.dirname(script_dir)
output_dir = os.path.join(project_root, "docs", "architecture")
os.makedirs(output_dir, exist_ok=True)
output_path = os.path.join(output_dir, "request-flow")

with Diagram(
    "Request Flow — Cloud Platform FinOps",
    filename=output_path,
    show=False,
    direction="LR",
    graph_attr={"dpi": "150", "bgcolor": "white"},
):
    client = Client("Client")
    alb = ALB("ALB")
    ecs = Fargate("ECS Fargate")
    dynamodb = Dynamodb("DynamoDB")
    s3 = S3("S3\n(Artifacts)")
    cloudwatch = Cloudwatch("CloudWatch")
    cost_lambda = Lambda("Lambda\n(Cost Governance)")
    sns = SNS("SNS\n(Cost Alert)")
    github = GithubActions("GitHub Actions")
    ecr = ECR("ECR")

    # Main request path
    client >> Edge(color="blue", label="HTTPS") >> alb >> Edge(color="blue") >> ecs

    # Data paths
    ecs >> Edge(color="orange", label="Read/Write") >> dynamodb
    ecs >> Edge(color="grey", label="Artifacts") >> s3

    # Cost governance
    cloudwatch >> Edge(color="red", label="Alarm Trigger") >> cost_lambda
    cost_lambda >> Edge(color="red", style="dashed", label="Business Hours Check") >> ecs
    cost_lambda >> Edge(color="orange", label="Cost Alert") >> sns

    # CI/CD path
    github >> Edge(color="green", label="CI/CD Deploy") >> ecr >> Edge(color="green") >> ecs
