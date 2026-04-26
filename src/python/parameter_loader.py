"""
parameter_loader.py - 参数加载模块

支持从YAML文件加载参数配置，以及加载默认参数配置。
"""

import os
from typing import Dict, Any, Optional
from pathlib import Path

from .strategy import GameParameters


def load_default_parameters() -> GameParameters:
    """
    加载默认参数配置

    默认参数基于中国医保场景设计，参考：
    - 国家医保局《医疗保障基金使用监督管理条例》
    - DRG/DIP付费监管办法
    - 医保飞检典型案例

    Returns:
        GameParameters实例
    """
    return GameParameters()


def load_from_yaml(yaml_path: str) -> GameParameters:
    """
    从YAML文件加载参数配置

    Args:
        yaml_path: YAML文件路径

    Returns:
        GameParameters实例

    Raises:
        FileNotFoundError: 文件不存在
        ValueError: YAML格式错误或参数验证失败
    """
    if not os.path.exists(yaml_path):
        raise FileNotFoundError(f"Parameter file not found: {yaml_path}")

    import yaml

    with open(yaml_path, "r", encoding="utf-8") as f:
        data = yaml.safe_load(f)

    if data is None:
        raise ValueError(f"Empty YAML file: {yaml_path}")

    try:
        params = GameParameters.from_dict(data)
    except TypeError as e:
        raise ValueError(f"Invalid parameter structure in {yaml_path}: {e}")

    # 验证参数
    errors = params.validate()
    if errors:
        raise ValueError(f"Parameter validation failed in {yaml_path}:\n" + "\n".join(f"  - {err}" for err in errors))

    return params


def save_to_yaml(parameters: GameParameters, yaml_path: str) -> None:
    """
    将参数保存到YAML文件

    Args:
        parameters: GameParameters实例
        yaml_path: 输出文件路径
    """
    import yaml

    os.makedirs(os.path.dirname(yaml_path) or ".", exist_ok=True)

    with open(yaml_path, "w", encoding="utf-8") as f:
        yaml.dump(parameters.to_dict(), f, default_flow_style=False, allow_unicode=True)


def get_parameter_file_path(filename: str) -> str:
    """
    获取参数文件的绝对路径

    优先从当前目录的data/子目录查找，然后从模块目录的data/子目录查找

    Args:
        filename: 参数文件名

    Returns:
        参数文件绝对路径
    """
    # 优先查找当前目录
    local_path = os.path.join("data", filename)
    if os.path.exists(local_path):
        return os.path.abspath(local_path)

    # 查找模块目录
    module_dir = os.path.dirname(os.path.abspath(__file__))
    module_data_path = os.path.join(module_dir, "..", "..", "data", filename)
    if os.path.exists(module_data_path):
        return os.path.abspath(module_data_path)

    # 返回相对路径（供load_from_yaml抛出FileNotFoundError）
    return local_path


def list_available_parameter_files() -> Dict[str, str]:
    """
    列出所有可用的参数文件

    Returns:
        文件名到绝对路径的字典
    """
    files = {}

    # 查找当前目录的data/
    local_data_dir = os.path.join("data")
    if os.path.isdir(local_data_dir):
        for filename in os.listdir(local_data_dir):
            if filename.endswith(".yaml") or filename.endswith(".yml"):
                files[filename] = os.path.abspath(os.path.join(local_data_dir, filename))

    # 查找模块目录的data/
    module_dir = os.path.dirname(os.path.abspath(__file__))
    module_data_dir = os.path.join(module_dir, "..", "..", "data")
    if os.path.isdir(module_data_dir):
        for filename in os.listdir(module_data_dir):
            if filename.endswith(".yaml") or filename.endswith(".yml"):
                abs_path = os.path.abspath(os.path.join(module_data_dir, filename))
                if filename not in files:
                    files[filename] = abs_path

    return files


def create_sample_parameter_file(output_dir: str = "data") -> str:
    """
    创建示例参数文件

    Args:
        output_dir: 输出目录

    Returns:
        创建的文件路径
    """
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, "params_default.yaml")

    params = load_default_parameters()
    save_to_yaml(params, output_path)

    return output_path
